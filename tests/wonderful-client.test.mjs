import assert from "node:assert/strict";
import test from "node:test";
import { createClientFromEnv, readWonderfulEnv, WonderfulClient } from "../lib/wonderful/client.ts";

const origin = "https://wonderful.example.test";
const apiKey = "fixture-key";
const agentId = "fixture-agent";
const sessionId = "fixture/session";
const cursor = "12345-0";
const event = {
  event_id: "fixture-event",
  cursor: "12346-0",
  speaker: "agent",
  data: { type: "text", text: "Hello from the fixture." },
};

for (const { name, workspaceId, path } of [
  { name: "workspace", workspaceId: " fixture/workspace ", path: "/api/workspace/fixture%2Fworkspace/v3/chat" },
  { name: "legacy", path: "/api/v3/chat" },
]) {
  test(`${name}: create, send, hangup, poll, and SSE use the same chat base`, async () => {
    const created = { session_id: sessionId, cursor };
    const sent = { event_id: "fixture-send", status: "accepted" };
    const polled = { events: [event], cursor: event.cursor, has_more: false };
    const fixtures = [
      () => workspaceId
        ? Response.json({ status: 200, data: created }, { status: 200 })
        : Response.json(created, { status: 201 }),
      () => Response.json(sent, { status: 202 }),
      () => Response.json(sent, { status: 202 }),
      () => Response.json(polled),
      () => new Response(`data: ${JSON.stringify(event)}\n\n`, { headers: { "content-type": "text/event-stream" } }),
    ];
    const calls = [];
    const client = new WonderfulClient({
      baseUrl: `${origin}/`,
      apiKey,
      agentId,
      workspaceId,
      fetchImpl: async (url, init) => {
        calls.push({ url, method: init.method, headers: new Headers(init.headers), body: init.body });
        const fixture = fixtures.shift();
        assert.ok(fixture, "Unexpected Wonderful request");
        return fixture();
      },
    });

    const metadata = { app: "travello" };
    const first = { data: { type: "text", text: "Hello" }, metadata };
    const followUp = { data: { type: "text", text: "What can I see in Cape Town?" }, metadata };
    assert.deepEqual(await client.createSession(first), created);
    assert.deepEqual(await client.sendMessage(sessionId, followUp), sent);
    assert.deepEqual(await client.hangup(sessionId), sent);
    assert.deepEqual(await client.pollEvents(sessionId, cursor, { block: 10 }), polled);
    const streamed = [];
    for await (const item of client.streamEvents(sessionId, cursor)) streamed.push(item);
    assert.deepEqual(streamed, [event]);
    assert.equal(fixtures.length, 0);

    const chat = `${origin}${path}`;
    const session = `${chat}/fixture%2Fsession`;
    assert.deepEqual(calls.map(({ method, url }) => [method, url]), [
      ["POST", chat], ["POST", session], ["POST", session],
      ["GET", `${session}?cursor=${cursor}&block=10`],
      ["GET", `${session}?cursor=${cursor}`],
    ]);
    assert.deepEqual(JSON.parse(calls[0].body), {
      agent_id: agentId, source: "in_website", capabilities: { text_streaming: { protocol: 1 } }, ...first,
    });
    assert.deepEqual(JSON.parse(calls[1].body), followUp);
    assert.deepEqual(JSON.parse(calls[2].body), { data: { type: "action", action: { type: "hangup" } } });
    assert.equal(calls[3].body, undefined);
    for (const { headers } of calls) assert.equal(headers.get("x-api-key"), apiKey);
    assert.equal(calls[3].headers.get("content-type"), "application/json");
    assert.equal(calls[4].headers.get("accept"), "text/event-stream");
  });
}

test("server env selects scoped poll and legacy SSE unless overridden", async (t) => {
  const env = {
    WONDERFUL_MODE: "live",
    WONDERFUL_API_URL: origin,
    WONDERFUL_API_KEY: apiKey,
    WONDERFUL_AGENT_ID: agentId,
  };
  const scoped = { ...env, WONDERFUL_WORKSPACE_ID: "fixture-workspace" };
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ session_id: sessionId, cursor }));
  const client = createClientFromEnv(readWonderfulEnv(scoped));
  assert.equal(client.transport, "poll");
  await client.createSession({});
  assert.equal(fetch.mock.calls[0].arguments[0], `${origin}/api/workspace/fixture-workspace/v3/chat`);
  assert.equal(createClientFromEnv(readWonderfulEnv(env)).transport, "sse");
  assert.equal(createClientFromEnv(readWonderfulEnv({ ...env, WONDERFUL_WORKSPACE_ID: " " })).transport, "sse");
  assert.equal(createClientFromEnv(readWonderfulEnv({ ...scoped, WONDERFUL_TRANSPORT: "SSE" })).transport, "sse");
  assert.equal(createClientFromEnv(readWonderfulEnv({ ...env, WONDERFUL_TRANSPORT: "poll" })).transport, "poll");
});

test("a successful create HTTP status without a usable session_id fails before any event request", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const invalidBodies = [
    undefined, {}, { id: sessionId }, { session_id: null }, { session_id: 123 }, { session_id: " " },
    { status: "200", data: { session_id: sessionId, cursor } },
    { status: 200, data: [{ session_id: sessionId, cursor }] },
    { status: 200, data: { id: sessionId, cursor } },
    { status: 200, data: { session: { session_id: sessionId, cursor } } },
    { status: 200, data: { session_id: " ", cursor } },
  ];
  for (const body of invalidBodies) {
    const calls = [];
    const client = new WonderfulClient({
      baseUrl: origin,
      apiKey,
      agentId,
      workspaceId: "fixture-workspace",
      fetchImpl: async (url, init) => {
        calls.push([init.method, url]);
        return body === undefined ? new Response(null, { status: 201 }) : Response.json(body, { status: 201 });
      },
    });

    await assert.rejects(async () => {
      const session = await client.createSession({});
      await client.pollEvents(session.session_id, session.cursor);
    }, {
      status: 502,
      code: "invalid_create_response",
      detail: undefined,
    });
    assert.deepEqual(calls, [["POST", `${origin}/api/workspace/fixture-workspace/v3/chat`]]);
  }
  assert.equal(warn.mock.callCount(), invalidBodies.length);
});

const diagnosticPrefix = "wonderful.chat.create.invalid_response ";

test("invalid create logs only allowlisted field paths and types, never values, raw media types, or arbitrary keys", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const prompt = "private-fixture-prompt";
  const client = new WonderfulClient({
    baseUrl: origin,
    apiKey,
    agentId,
    fetchImpl: async () => Response.json({
      session_id: null,
      cursor: 314159,
      data: {
        chatId: "private-fixture-chat",
        session: {
          id: "private-fixture-session",
          cursor: "private-fixture-cursor",
          ["private-fixture-map-key"]: { id: "private-fixture-value" },
          payload: { session_id: "too-deep-fixture-id" },
        },
        api_key: apiKey,
      },
      result: [{ id: "array-fixture-id" }],
      payload: { prompt },
      ["top-level-private-fixture-key"]: true,
    }, { status: 200, headers: { "content-type": "application/x-private-fixture+json; token=private-fixture-token" } }),
  });
  await assert.rejects(client.createSession({ data: { type: "text", text: prompt } }), { code: "invalid_create_response" });
  assert.deepEqual(warn.mock.calls.map(({ arguments: args }) => args), [
    [diagnosticPrefix + JSON.stringify({
      status: 200,
      contentType: "other-json",
      bodyType: "object",
      fields: {
        session_id: "null", cursor: "number", data: "object", "data.chatId": "string", "data.session": "object",
        "data.session.id": "string", "data.session.cursor": "string", "data.session.payload": "object",
        result: "array", payload: "object",
      },
      truncated: false,
    })],
  ]);
});

test("invalid create bounds logged fields and summarizes non-JSON without logging its text", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const leaf = { id: "private", status: "private", error: "private", message: "private" };
  const repeated = { ...leaf, data: leaf, session: leaf, chat: leaf, conversation: leaf };
  const responses = [
    Response.json({ data: repeated, session: repeated, response: repeated }),
    new Response("<html>private body</html>", { headers: { "content-type": "text/html; private=secret" } }),
  ];
  const client = new WonderfulClient({ baseUrl: origin, apiKey, agentId, fetchImpl: async () => responses.shift() });
  await assert.rejects(client.createSession({}), { code: "invalid_create_response" });
  await assert.rejects(client.createSession({}), { code: "invalid_create_response" });
  const [bounded, html] = warn.mock.calls.map(({ arguments: [line] }) => JSON.parse(line.slice(diagnosticPrefix.length)));
  assert.equal(Object.keys(bounded.fields).length, 32);
  assert.equal(bounded.truncated, true);
  assert.deepEqual(html, { status: 200, contentType: "text/html", bodyType: "string", fields: {}, truncated: false });
  assert.ok(warn.mock.calls.every(({ arguments: [line] }) => !line.includes("private")));
});

test("valid creates and upstream HTTP errors do not emit shape diagnostics", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const responses = [Response.json({ session_id: sessionId, cursor }), new Response(null, { status: 403 })];
  const client = new WonderfulClient({ baseUrl: origin, apiKey, agentId, fetchImpl: async () => responses.shift() });
  assert.deepEqual(await client.createSession({}), { session_id: sessionId, cursor });
  await assert.rejects(client.createSession({}), { code: "forbidden" });
  assert.equal(warn.mock.callCount(), 0);
});

test("create still supports the existing starting cursor fallback", async () => {
  const client = new WonderfulClient({
    baseUrl: origin,
    apiKey,
    agentId,
    fetchImpl: async () => Response.json({ session_id: sessionId }, { status: 201 }),
  });
  assert.deepEqual(await client.createSession({}), { session_id: sessionId, cursor: "0-0" });
});

test("404 errors distinguish create, send, poll, and stream", async () => {
  const client = new WonderfulClient({
    baseUrl: origin,
    apiKey,
    agentId,
    workspaceId: "fixture-workspace",
    fetchImpl: async () => Response.json({ message: "not found" }, { status: 404 }),
  });
  const errorAt = (stage) => ({
    code: "not_found",
    message: `Wonderful resource not found while ${stage} (404): not found`,
  });
  await assert.rejects(client.createSession({}), errorAt("creating a chat session"));
  await assert.rejects(client.sendMessage(sessionId, { data: { type: "text", text: "Hello" } }), errorAt("sending an event"));
  await assert.rejects(client.pollEvents(sessionId), errorAt("polling for events"));
  await assert.rejects(client.streamEvents(sessionId).next(), errorAt("opening the event stream"));
});
