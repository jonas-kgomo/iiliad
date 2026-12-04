# Wonderful workspace chat

Set these server-side environment variables in the Vercel Preview environment for
testing, and in Production when ready to deploy:

| Variable | Value |
| --- | --- |
| `WONDERFUL_MODE` | `live` |
| `WONDERFUL_API_URL` | The Wonderful API origin for the workspace (no path) |
| `WONDERFUL_API_KEY` | Server-side key authorized for chat create, send, and read in that workspace |
| `WONDERFUL_AGENT_ID` | ID of the Wonderful agent in that workspace |
| `WONDERFUL_WORKSPACE_ID` | ID of the workspace; leave unset to retain legacy `/api/v3/chat` routes |
| `WONDERFUL_TRANSPORT` | Optional `poll` or `sse` override |

With a workspace ID, Iliad creates sessions at `/api/workspace/{workspace_id}/v3/chat`
and sends and polls at that path plus `/{session_id}`. It defaults to JSON polling
with a 10-second long poll, under the HTTP client's 20-second timeout. Without a
workspace ID, the default remains SSE. The transport override takes precedence.
The browser still receives Iliad's `/api/chat` stream in either case.

The supplied traces confirm scoped create, send, and poll routes. Fixture tests
cover the app's expected response schema, but those traces did not include response
bodies or establish whether the deployment's `x-api-key` has the same access.
Scoped SSE was not covered by the traces. Before enabling production, confirm that
a new Preview trip receives an agent reply and a follow-up in the same session.
Use a new trip for this check: an old session may belong to a different API scope.

If a new chat cannot get a session ID, inspect the server-to-server trace for
the session-creation POST: record the API origin, scoped or unscoped route
template, HTTP status, response content type, request ID, and the response's
JSON keys and field types (including any nested session ID and cursor). Iliad
expects a non-empty top-level `session_id` and does not infer it from other
fields. If that field is present but event reads fail, compare the ID passed to
the first GET (and the follow-up POST, if any) against the create response. Note
the route template, polling query or SSE Accept header, status, and request ID.
Use consistent placeholders for IDs; do not share credentials or message text.
Iliad's public status endpoint cannot confirm workspace scoping or transport.

Run the network-free client tests with Node.js 22.18+:

```sh
node --experimental-transform-types --test tests/wonderful-client.test.mjs
```
