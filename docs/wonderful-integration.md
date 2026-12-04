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
flat `{ session_id, cursor }` response. A production smoke test reached
“Connected” after creation but failed while reading a successful scoped GET.
The production poll body and scoped SSE remain unconfirmed.

Iliad accepts a flat poll page or `{ status, data }` with a finite numeric
`status` and the same page in `data`. A page requires `events` (an array of
valid Wonderful chat events, possibly empty), a nonblank string `cursor`,
and boolean `has_more`. The client preserves event order and cursors. The next
GET within a turn uses the page cursor; the next user turn still resumes from
the last event cursor processed by the adapter. Unknown shapes produce
`invalid_poll_response`, not an empty page or a fallback reply.

## Smoke test and capture a diagnostic if needed

After deploying, start a new trip: an old session may belong to a different API
scope. Verify the opening reply and one harmless follow-up in the same session.
If the UI instead shows `invalid_create_response` or `invalid_poll_response`,
the server writes one corresponding `wonderful.chat.create.invalid_response`
or `wonderful.chat.poll.invalid_response` warning per rejected successful
upstream response. Each warning includes the HTTP status, a normalized content
type, and at most 32 allowlisted field paths with types. Poll diagnostics sample
only the shape of the first event in each candidate `events` array. Neither
warning includes raw upstream keys, field values, identifiers, or message text.

1. Wait until a deployment containing the diagnostic is **Ready**. Use
   Preview only if it already has the workspace's live configuration.
2. In [Vercel → iiliad → Logs](https://vercel.com/jonaskgomos-projects/iiliad/logs)
   (runtime logs, not build logs), select that deployment and its environment.
   Filter to route `/api/chat` and method `POST`, search for the relevant
   warning, and enable **Live**. The browser request is a POST even when
   the failing upstream request is a GET.
3. In a separate fresh browser session, open the deployed app, enter one
   harmless text-only travel question in the homepage form, and submit once.
   If it replies, send one harmless follow-up. If either turn errors, do not
   retry or take any booking action.
4. Open that invocation and copy only the matching warning line from **Log
   Messages**. Do not copy the full invocation, request headers, or chat body.
   The route streams errors, so its HTTP status may be 200. If there's no
   warning, report whether the UI showed a reply or a different error.

Iliad's public status endpoint cannot confirm workspace scoping or transport.

Run the network-free client tests with Node.js 22.18+:

```sh
node --experimental-transform-types --test tests/wonderful-client.test.mjs
```
