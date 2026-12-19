### Fixed

- The Fleet Collector now pauses history processing when full, checks `queue_full` per batch, tracks mapped alerts across `alerts_off`, handles clock rollback, and discards metrics on `shape_changed`.
