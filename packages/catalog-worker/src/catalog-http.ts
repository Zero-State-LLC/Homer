/**
 * Steps shared by admin routes that keep reviewed configuration: the admin Access check, the
 * If-Match revision, a bounded JSON body, and a read-only page. Each step returns its value, or
 * the refusal to send.
 */
import type { JWTVerifyGetKey } from "jose";
import { validateAccessConfig, verifyAccess, type AccessConfig } from "./access.js";
import { json, readBytes } from "./http.js";

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** The admin caller's principal digest. */
export async function adminPrincipal(
  request: Request,
  env: AccessConfig,
  key?: JWTVerifyGetKey,
): Promise<string | Response> {
  try {
    validateAccessConfig(env);
  } catch {
    return json({ error: "access_not_configured" }, 503);
  }
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) {
    return json({ error: "cross_origin_denied" }, 403);
  }
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token || token.length > 16384) return json({ error: "unauthorized" }, 401);
  try {
    return await verifyAccess(token, env, true, key);
  } catch {
    return json({ error: "unauthorized" }, 401);
  }
}

/** The quoted revision a write was based on. */
export function expectedRevision(request: Request): number | Response {
  const match = request.headers.get("If-Match");
  if (!match) return json({ error: "precondition_required" }, 428);
  if (!/^"(0|[1-9][0-9]*)"$/.test(match)) return json({ error: "invalid_precondition" }, 400);
  const expected = Number(match.slice(1, -1));
  if (!Number.isSafeInteger(expected)) return json({ error: "invalid_precondition" }, 400);
  return expected;
}

/** A JSON body of at most `limit` bytes, parsed but not yet checked. */
export async function readJsonBody(
  request: Request,
  limit: number,
): Promise<{ body: unknown } | Response> {
  if (
    request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase() !== "application/json"
  ) {
    return json({ error: "unsupported_media_type" }, 415);
  }
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(await readBytes(request, limit));
    return { body: JSON.parse(text) as unknown };
  } catch (error) {
    const tooLarge = error instanceof Error && error.message === "body_too_large";
    return json({ error: tooLarge ? "body_too_large" : "invalid_json" }, tooLarge ? 413 : 400);
  }
}

/** A page with no script, no form target and no framing. */
export function readOnlyPage(html: string): Response {
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    },
  });
}
