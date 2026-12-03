# ADR 021: a Homer MCP server for agents

Status: proposed by Badri on 2026-11-30, under the draft
[client-server intent](../../docs/intent/client-server-aws.md). Not accepted.
Decision: D29 in
[the decisions receipt](../../docs/receipts/architecture-decisions-2026-11-30.md).
Depends on: O18 (later agentic features).

## Context

Agents help manage Homer (D28). Today they can call HTTP routes with a token.
Coding agents (Claude Code, Codex, Hermes and others) also speak the Model
Context Protocol (MCP), and the glossary already expects "an MCP or API caller"
(`CONTEXT.md`, Scope). The foundation intent named "HOME's API and MCP gateway".
Badri asked for an MCP server in this proposal (D29).

## Decision

1. **The MCP server is part of `homer-api`.** It serves people's agents, and ADR
   018 puts a new concern in the service of its caller. It is served at
   `/mcp` on the API host name, using MCP's Streamable HTTP transport. It is not
   a fourth service.
2. **Same credentials and Permissions as the API.** An MCP client sends a
   personal access token as `Authorization: Bearer`
   ([ADR 019](019-identity-and-access-on-aws.md)). Each tool declares the
   Permission it needs. A tool the token lacks the Permission for is not listed
   for that token, and calling it anyway answers a permission error. Browser
   sessions are not accepted on `/mcp`. Machine tokens are refused.
3. **Tools call the same operations as the REST API.** Each tool wraps one
   operation in the OpenAPI document, with the same validation, revisions
   (`If-Match` becomes a `revision` argument), refusal codes and history. No
   tool can do what its REST operation cannot. The first tools are the read
   operations plus the writes already in the API:
   - repository mappings;
   - runner fleet configuration and machine lifecycle operations;
   - Buzz channels.

   Each phase spec lists its tools.
4. **Writes keep every rule.**
   - A write tool returns the server's result, never an assumed one.
   - An uncertain result is reported as uncertain and never retried
     automatically.
   - Activity Events can only be appended by Collectors and corrected with
     evidence; no tool edits one.
   - No tool writes a record another system is the Authority for.
5. **Attribution.** A tool call by an Agent token is recorded with the Agent's
   workload principal and its Accountable Human, exactly as a REST call is.
6. **One Mind content is never exposed** through any tool or resource.
7. **More agentic features are decided later** (O18): for example agent-run
   Curator workflows, suggested Corrections for review, or Work Session claims.
   They come with their own spec.

## Options considered

| Option | Why |
| --- | --- |
| **MCP inside `homer-api`, tools generated from the API's operations (chosen)** | One set of rules and Permissions; no second write path |
| A separate `homer-mcp` service | Another deployable and role for the same callers; ADR 018 says a new concern joins its caller's service |
| A local MCP server that wraps the REST API on each agent's machine | Works with any MCP client, but splits validation and versioning across machines |

## Consequences

- Phase P7 builds the server after the API phases it wraps. Its spec lists the
  tools, their Permissions, and tests that each tool and its REST operation
  give the same result.
- MCP clients must be able to send a bearer token header; Claude Code and most
  remote MCP clients can. MCP's own OAuth authorization flow is not used in v1.
- The MCP SDK version is pinned, and the protocol version is recorded in the
  phase spec.

## References

- [Model Context Protocol specification](https://modelcontextprotocol.io/specification)
- [ADR 018](018-three-services-by-caller.md), [ADR 019](019-identity-and-access-on-aws.md)
- [API spec](../api/README.md)
