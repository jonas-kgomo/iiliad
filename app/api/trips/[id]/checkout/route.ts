import { NextResponse } from "next/server";
import { getAdapter } from "@/lib/wonderful/adapter";
import { forceMock, jsonError } from "@/lib/server/http";
import type { TripSnapshot } from "@/lib/wonderful/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** POST /api/trips/[id]/checkout → create_checkout. Requires `approved: true` (explicit traveller approval). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = (await req.json()) as { approved?: boolean; snapshot: TripSnapshot; conversationId?: string; cursor?: string; returnUrl?: string };
    if (body.approved !== true) {
      return NextResponse.json(
        { error: { code: "approval_required", message: "Explicit traveller approval is required before checkout." } },
        { status: 400 },
      );
    }
    const adapter = getAdapter({ forceMock: forceMock(req) });
    const res = await adapter.createCheckout(
      { tripId: id, approved: true, returnUrl: body.returnUrl },
      { snapshot: body.snapshot, conversationId: body.conversationId, cursor: body.cursor },
    );
    return NextResponse.json(res, { status: 201 });
  } catch (e) {
    return jsonError(e);
  }
}
