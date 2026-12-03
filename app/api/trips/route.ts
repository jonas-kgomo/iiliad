import { NextResponse } from "next/server";
import { getAdapter } from "@/lib/wonderful/adapter";
import { forceMock, jsonError } from "@/lib/server/http";
import type { CreateTripInput, OperationContext, OptionKind, TripSnapshot } from "@/lib/wonderful/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/trips?id=…  → get_trip */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: { code: "bad_request", message: "Missing ?id=" } }, { status: 400 });
  try {
    const adapter = getAdapter({ forceMock: forceMock(req) });
    return NextResponse.json(await adapter.getTrip({ tripId: id }, {}));
  } catch (e) {
    return jsonError(e);
  }
}

/** POST /api/trips → create_trip  (or { action: "lookup_locations", query }) */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as (CreateTripInput & { action?: string; query?: string; limit?: number }) | undefined;
    const adapter = getAdapter({ forceMock: forceMock(req) });
    if (body?.action === "lookup_locations") {
      return NextResponse.json(await adapter.lookupLocations({ query: body.query ?? "", limit: body.limit }));
    }
    const res = await adapter.createTrip({ title: body?.title, preferences: body?.preferences, groupCode: body?.groupCode });
    return NextResponse.json(res, { status: 201 });
  } catch (e) {
    return jsonError(e);
  }
}

interface PatchBody {
  action: "select_options" | "clear_selection";
  tripId: string;
  optionIds?: string[];
  kind?: OptionKind;
  snapshot: TripSnapshot;
  conversationId?: string;
  cursor?: string;
}

/** PATCH /api/trips → select_options | clear_selection */
export async function PATCH(req: Request) {
  try {
    const body = (await req.json()) as PatchBody;
    if (!body?.tripId || !body.snapshot) throw new Error("tripId and snapshot are required.");
    const adapter = getAdapter({ forceMock: forceMock(req) });
    const ctx: OperationContext = { snapshot: body.snapshot, conversationId: body.conversationId, cursor: body.cursor };
    if (body.action === "select_options") {
      return NextResponse.json(await adapter.selectOptions({ tripId: body.tripId, optionIds: body.optionIds ?? [] }, ctx));
    }
    if (body.action === "clear_selection") {
      return NextResponse.json(await adapter.clearSelection({ tripId: body.tripId, kind: body.kind }, ctx));
    }
    throw new Error(`Unknown action: ${(body as any).action}`);
  } catch (e) {
    return jsonError(e);
  }
}
