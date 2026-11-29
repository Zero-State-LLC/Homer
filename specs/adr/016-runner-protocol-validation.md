# 016. Keep runner protocol validation independent of Durable Object storage

Status: proposed for review with the implementation.

The [runner controller server contract](../runner-controller/spec.md#server-contract) requires strict report and enrollment validation. The [fleet monitoring spec](../fleet-monitoring/spec.md#machine-list) extends runner configuration with monitored machines and retains version 1 readers. HTTP requests, direct RPC calls and historical storage reads all depend on these rules.

Keep one catalog-local protocol module for these inputs. HTTP handlers and RunnerFleetObject call it directly. Checking at both entry points is intentional: a valid HTTP request and a trusted binding call have different paths into storage. The Durable Object owns authorization, optimistic concurrency, transactions, ordering and durable receipts. Shared-contracts continues to own the portable runner receipt encoding.

Keeping the parsers in runner-store tied a plain configuration read to the Workers runtime. Moving every configuration detail to shared-contracts would expose the catalog's internal validation choices to unrelated packages. The catalog-local module removes the runtime dependency while retaining the existing package API. A Node test reads historical and current configurations; the workerd suites still exercise bindings and storage.
