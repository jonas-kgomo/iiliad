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

Production confirmed that scoped create returns HTTP 200 with a numeric `status`
and `data.session_id` and `data.cursor` strings. Iliad also accepts the legacy
flat `{ session_id, cursor }` response. Poll response bodies and scoped SSE
have not been confirmed in production. After deploying, start a new trip and
confirm it receives an agent reply and a follow-up in the same session.
Use a new trip for this check: an old session may belong to a different API scope.

## Capture one create-response diagnostic

Iliad expects a non-empty `session_id` in the `data` envelope or in the legacy
flat response. It does not infer IDs from other fields. When Wonderful returns a
successful HTTP response that fails this check, the server writes one
`wonderful.chat.create.invalid_response` warning.
It contains the upstream status, a normalized content type, and at most 32
allowlisted field paths with types, with no field values or array contents.

1. Wait until a deployment containing the diagnostic is **Ready**. Use
   Preview only if it already has the workspace's live configuration.
2. In [Vercel → iiliad → Logs](https://vercel.com/jonaskgomos-projects/iiliad/logs)
   (runtime logs, not build logs), select that deployment and its environment.
   Filter to route `/api/chat` and method `POST`, search for
   `wonderful.chat.create.invalid_response`, and enable **Live**.
3. In a separate fresh browser session, open the deployed app, enter one
   harmless text-only travel question in the homepage form, and submit once.
   Do not retry or take any booking action. A malformed create will surface as
   `invalid_create_response` in Iliad.
4. Open that invocation and copy only the matching warning line from **Log
   Messages**. Do not copy the full invocation, request headers, or chat body.
   The route streams errors, so its HTTP status may be 200. If there's no
   warning, report whether the UI showed a reply or a different error.

If a valid create is followed by an event-read failure, compare the ID passed
to the first GET against the create response using consistent placeholders.
Iliad's public status endpoint cannot confirm workspace scoping or transport.

Run the network-free client tests with Node.js 22.18+:

```sh
node --experimental-transform-types --test tests/wonderful-client.test.mjs
```
