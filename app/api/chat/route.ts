import { NextResponse } from "next/server";
import { getAdapter } from "@/lib/wonderful/adapter";
import { forceMock } from "@/lib/server/http";
import type { ChatRequest, ChatStreamChunk } from "@/lib/wonderful/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * POST /api/chat — one user turn. Responds with NDJSON (`application/x-ndjson`), one
 * ChatStreamChunk per line: meta, status, text_delta, text, suggestions, preferences, options, itinerary, …
 * Only this server route talks to Wonderful; the browser never sees the API key.
 */
export async function POST(req: Request) {
  let body: ChatRequest;
  try {
    body = (await req.json()) as ChatRequest;
  } catch {
    return NextResponse.json({ error: { code: "bad_request", message: "Invalid JSON body." } }, { status: 400 });
  }
  if (!body?.tripId || typeof body.message !== "string" || !body.trip) {
    return NextResponse.json({ error: { code: "bad_request", message: "tripId, message and trip are required." } }, { status: 400 });
  }

  const adapter = getAdapter({ forceMock: forceMock(req) });
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (c: ChatStreamChunk) => controller.enqueue(encoder.encode(JSON.stringify(c) + "\n"));
      try {
        for await (const chunk of adapter.chat(body, req.signal)) send(chunk);
      } catch (e) {
        send({ type: "error", code: "server_error", message: (e as Error).message, recoverable: true });
        send({ type: "done" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Travello-Mode": adapter.mode,
    },
  });
}
