import { DurableObject } from "cloudflare:workers";
import {
  EMPTY_CURATOR_PROFILES,
  parseCuratorProfileSnapshot,
  recordQualification,
  replaceProfiles,
  switchActiveProfile,
  type CuratorProfileSnapshot,
  type ProfileChange,
} from "@zs-home/curator-runner/profiles";

type Operation = "replace" | "switch" | "qualify";

/** One switch of the active Curator Profile, as its history row recorded it. */
export interface RecordedSwitch {
  /** The catalog revision the switch wrote. */
  readonly revision: number;
  readonly from: string | null;
  readonly to: string;
  readonly principalDigest: string;
  readonly recordedAt: string;
}

/**
 * The Curator Profile catalog, with immutable history like the Buzz channel allowlist. Every
 * write is one row: the whole snapshot, the operation, a digest of the principal who made it, and
 * when. That history is also the durable record of each switch, before and after.
 */
export class CuratorProfileCatalogObject extends DurableObject<unknown> {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS curator_profile_history (
        revision INTEGER PRIMARY KEY CHECK(revision > 0), snapshot TEXT NOT NULL,
        operation TEXT NOT NULL CHECK(operation IN ('replace', 'switch', 'qualify')),
        principal_digest TEXT NOT NULL, recorded_at TEXT NOT NULL
      ) STRICT;
      CREATE TRIGGER IF NOT EXISTS curator_profile_no_update
        BEFORE UPDATE ON curator_profile_history
        BEGIN SELECT RAISE(ABORT, 'Curator Profile history is immutable'); END;
      CREATE TRIGGER IF NOT EXISTS curator_profile_no_delete
        BEFORE DELETE ON curator_profile_history
        BEGIN SELECT RAISE(ABORT, 'Curator Profile history is immutable'); END;
    `);
  }

  /** Revision 0, with no options and none active, until someone saves one. */
  read(): CuratorProfileSnapshot {
    return (
      this.snapshotRow(
        "SELECT revision, snapshot FROM curator_profile_history ORDER BY revision DESC LIMIT 1",
      ) ?? EMPTY_CURATOR_PROFILES
    );
  }

  /** The snapshot at one catalog revision, or null when there is none. */
  readRevision(revision: number): CuratorProfileSnapshot | null {
    if (revision === 0) return EMPTY_CURATOR_PROFILES;
    return this.snapshotRow(
      "SELECT revision, snapshot FROM curator_profile_history WHERE revision = ?",
      revision,
    );
  }

  replace(expectedRevision: number, input: unknown, principalDigest: string): ProfileChange {
    return this.commit("replace", principalDigest, (current) =>
      replaceProfiles(current, expectedRevision, input),
    );
  }

  switchActive(
    expectedRevision: number,
    profileId: string,
    principalDigest: string,
  ): ProfileChange {
    return this.commit("switch", principalDigest, (current) =>
      switchActiveProfile(current, expectedRevision, profileId),
    );
  }

  /** For the Qualification dry run only; no HTTP route reaches it. */
  recordQualification(
    expectedRevision: number,
    input: unknown,
    principalDigest: string,
  ): ProfileChange {
    return this.commit("qualify", principalDigest, (current) =>
      recordQualification(current, expectedRevision, input),
    );
  }

  /** The switch that wrote `revision`, or null when that revision was not a switch. */
  recordedSwitch(revision: number): RecordedSwitch | null {
    const row = this.ctx.storage.sql
      .exec<{ principal_digest: string; recorded_at: string }>(
        "SELECT principal_digest, recorded_at FROM curator_profile_history " +
          "WHERE revision = ? AND operation = 'switch'",
        revision,
      )
      .toArray()[0];
    const after = row ? this.readRevision(revision) : null;
    const before = row ? this.readRevision(revision - 1) : null;
    if (!row || after?.active == null || before === null) return null;
    return {
      revision,
      from: before.active,
      to: after.active,
      principalDigest: row.principal_digest,
      recordedAt: row.recorded_at,
    };
  }

  /** Re-checks the stored snapshot, so a bad row never reaches a caller. */
  private snapshotRow(query: string, ...bindings: number[]): CuratorProfileSnapshot | null {
    const row = this.ctx.storage.sql
      .exec<{ revision: number; snapshot: string }>(query, ...bindings)
      .toArray()[0];
    if (!row) return null;
    const snapshot = parseCuratorProfileSnapshot(JSON.parse(row.snapshot));
    if (snapshot.revision !== row.revision) throw new Error("catalog_integrity_failure");
    return snapshot;
  }

  private commit(
    operation: Operation,
    principalDigest: string,
    change: (current: CuratorProfileSnapshot) => ProfileChange,
  ): ProfileChange {
    if (!/^[a-f0-9]{64}$/.test(principalDigest)) throw new Error("invalid_principal");
    return this.ctx.storage.transactionSync(() => {
      const result = change(this.read());
      if (result.ok) {
        this.ctx.storage.sql.exec(
          "INSERT INTO curator_profile_history VALUES (?, ?, ?, ?, ?)",
          result.snapshot.revision,
          JSON.stringify(result.snapshot),
          operation,
          principalDigest,
          new Date().toISOString(),
        );
      }
      return result;
    });
  }
}
