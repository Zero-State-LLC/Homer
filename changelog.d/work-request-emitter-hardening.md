### Fixed

- The Work Request Emitter classifies Linear HTTP-200 GraphQL errors and `data: null` missing-Task responses accurately, checks redirected identifiers before parsing Task fields, rejects noncanonical and traversal source IDs, hardens `op://` references and NUL/multiline secret checks, rejects empty or whitespace-only store settings, and escapes all non-ASCII UTF-16 code units in judge packets.
