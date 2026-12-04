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

Run the network-free client tests with Node.js 22.18+:

```sh
node --experimental-transform-types --test tests/wonderful-client.test.mjs
```
