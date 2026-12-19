### Fixed

- Harden `scripts/check-versions.mjs` and `scripts/version.mjs`: catch quoted, bracketed, and hyphenated Collector version literals; validate symlinked workspaces while rejecting paths outside the repository and deduplicating in-repo aliases; ignore fenced contract examples; validate and fold `changelog.d/*.md` fragments during releases; and stage backups in `writePlan` with rollback on mid-batch failures and guarded cleanup.
