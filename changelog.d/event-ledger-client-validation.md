### Fixed

- Harden the Event Ledger client and history verification: validate RPC head responses, normalize head entry digest case to lowercase, guard page slot and sequence property access, bound page length and page count (failing with `EventLedgerStorageError` when the page cap is exceeded), and reject malformed history entries with structured `EventLedgerIntegrityError` failures.
