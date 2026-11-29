# Fleet monitoring pilot and recovery

Use this procedure for ZER-83. Start with Delphi and one representative remote machine. Expand after the first report and recovery drill pass. The operator records actual outcomes in a dated receipt. This page supplies the procedure.

## Prepare staging

1. Identify the operator, release revision, staging hosts and rollback version. Verify the Event Ledger, catalog and intake deployment receipts in that order. Check the environment's ledger binding, shared catalog name and catalog namespace bindings. Configure the Collector's dedicated Access audience and service-token policy on intake's fleet report route. See the [intake deployment guide](intake.md).
2. In the catalog at `/v1/admin/machines`, register the confirmed machine ID, alias, kind, OS and architecture. A monitored machine needs no runner registration. Choose a sparkDash unit for each supported machine, or an SSH banner check for reachability alone.
3. For each sparkDash unit, follow the [read-only account specification](../../specs/fleet-monitoring/spec.md#read-only-machines). Use a dedicated key and account, including on Delphi. Verify effective group membership and key-only login. On Unix verify that `sudo -n true` is denied. On Windows verify standard-user membership and record which GPU counters it can read. Record unavailable metrics as unknown.
4. Inspect the monitoring key's restrictions and permitted loopback LLM ports. Verify a connection through the SSH forward succeeds only for an approved destination and fails outside that list. Record the required shutdown and clock-cap denial checks on an operator-approved disposable target with the same effective account policy. Treat unexpected privilege as a failed gate and remove the target from the pilot.
5. Run sparkDash v2.91.0 (source commit `86f972e`) on Delphi. Verify and record the actual image digest before use. Use the unprivileged container configuration in the spec or run the pinned Node release under its own user. Mount the monitoring key read-only. Configure Delphi itself as a remote unit. Enable Prometheus metrics and alert notifications. Bind to loopback. The current Collector reads sparkDash without a token, so account for local access when choosing the service host.
6. Publish the dashboard through the approved Cloudflare Tunnel and Access policy for Danny and Boof, with its hostname in `SPARKDASH_ALLOWED_HOSTS`, or through Tailscale Serve inside the tailnet. Verify authorized access and denial from outside that boundary.
7. Store the Collector service credential in 1Password. Using admin access, read `/v1/admin/fleet/collector`, bind its verified principal digest to the exact registered machine IDs, and read back the result. The PUT requires the quoted current revision in `If-Match` and the next revision in the body. On conflict or uncertain delivery, read the current binding before retrying.

## Start the Collector

Use one dedicated unprivileged service account and one Collector process per state file. Give that account a private writable state directory. Restrict the host-local configuration to its readers. Supply the service account with the 1Password references `FLEET_COLLECTOR_CLIENT_ID_REF` and `FLEET_COLLECTOR_CLIENT_SECRET_REF` and authorized access to resolve them. See the [Collector package](../../packages/fleet-collector/README.md).

Example configuration with fictitious names. Substitute the actual loopback port, approved hostnames, registered IDs and unit mapping.

```json
{
  "sparkdashUrl": "http://127.0.0.1:3000",
  "pinnedVersion": "2.91.0",
  "intakeUrl": "https://intake.example.test/v1/fleet/report",
  "frontDoorOrigin": "https://dashboard.example.test",
  "machines": [
    { "machineId": "pilot-host", "sparkdashUnit": "pilot-unit" },
    { "machineId": "pilot-peer", "ssh": { "host": "peer.example.test", "port": 22 } }
  ]
}
```

From a built checkout of the reviewed release, run the first poll as the service account with the continuous service stopped.

```sh
npm run fleet-collector -- --config /etc/fleet-collector/fleet-collector.json \
  --state /var/lib/fleet-collector/state.json --once
```

Require a `delivered` log with a successful status, then open `/v1/workspace/fleet` and verify the expected machines and new collected and received times. A zero process exit can also follow a failed delivery. The CLI discards the response body. Capture the readback as evidence. An SSH-only row establishes that an SSH server responds. It supplies no GPU or job-health evidence.

Install the same command under the Delphi service manager with an absolute executable path, the built checkout as working directory, the same account, configuration and persistent state, and omit `--once`. Configure restart on failure. Restart once and verify that the service reads the existing state and a new report arrives.

## Recovery and rotation

- Pause the Collector in staging. Refresh the fleet page once the last report is more than two minutes old and record stale status. Restart with the same state file and verify a newer receipt time and fresh readings.
- In a separate staging drill, interrupt the Collector's intake connection while observation continues. Observe a delivery failure and a queued test transition. Restore connectivity, allow backoff to elapse, then verify delivery, queue drain and exactly one Activity Event for the transition's Event Key. Preserve the state file on errors.
- To rotate the Access credential, stop the service, provision its replacement, update the secret reference or item and bind the new verified principal if it changes. Run one poll against existing state, verify readback, revoke the old credential and confirm it is denied. Resume the service. On failure keep observation marked stale and reconcile the binding and credential with the operator.
- To rotate the monitoring SSH key, add the replacement public key with the same restrictions, update the read-only mount, verify telemetry and forwarding restrictions on each target, then remove the old key and verify denial. Keep secret values and raw host details out of receipts.
- To back out the pilot, stop the service and disable its Collector binding. Preserve the queue, configuration revision and ledger history. Follow the [Worker rollback procedure](intake.md#rollback) if a Worker release must roll back.

## Acceptance receipt

Record environment, revision, timestamp, operator, Worker version references and Collector binding revision. For each machine record its ID, observation method, privilege-check result, first collected and received times, observed state and evidence reference. Add the stale and recovery times, queued Event Key, duplicate count, and outstanding exceptions. Keep credentials, SSH destinations and raw reports out of this record.

Expand only after the pilot passes. Repeat account and first-report checks for each machine. Track the separate Buzz delivery gate under ZER-115. Fleet-wide acceptance requires every configured machine in the view and one genuine sparkDash alert delivered to the Buzz homer channel. Record the Activity Event and Buzz message references together. See the [accepted fleet monitoring intent](../intent/fleet-monitoring.md) and [delivery criteria](../../specs/fleet-monitoring/spec.md).
