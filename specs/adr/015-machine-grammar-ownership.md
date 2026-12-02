# 015. Share portable machine grammar through the fleet contract

Status: proposed for review with the implementation.

The [fleet monitoring intent](../../docs/intent/fleet-monitoring.md) and [Machine list](../fleet-monitoring/spec.md#machine-list) give each Machine one ID across registration, observations and runner work. The controller and catalog already accepted the same lexical grammar. A change to it required editing several packages.

Use the existing fleet constants in shared-contracts. Export their existing module directly for callers that run without Node file access or a Workers validator. Keep both existing package entry points compatible. Removing this export would send the portable runner through a validator entry point or restore its copied rule.

Leave reserved IDs, query cardinality, enabled bindings and report freshness with the operations that own them. Retain separate Buzz template parameter rules. The Fleet Report schema remains the wire contract. A contract test checks parity with the portable grammar.
