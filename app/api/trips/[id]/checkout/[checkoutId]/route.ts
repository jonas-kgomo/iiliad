import { NextResponse } from "next/server";
import { getAdapter } from "@/lib/wonderful/adapter";
import { forceMock, jsonError } from "@/lib/server/http";
import type { CheckoutStatus } from "@/lib/wonderful/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const STATUSES: CheckoutStatus[] = ["pending", "paid", "declined", "expired", "cancelled"];

/**
 * GET /api/trips/[id]/checkout/[checkoutId] → get_checkout
 * Optional `?conversationId=&cursor=` (live) and `?mockState=` (mock-mode simulated outcome only).
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string; checkoutId: string }> }) {
  try {
    const { id, checkoutId } = await params;
    const sp = new URL(req.url).searchParams;
    const adapter = getAdapter({ forceMock: forceMock(req) });
    const mockState = adapter.mode === "mock" ? (sp.get("mockState") as CheckoutStatus | null) : null;
    const res = await adapter.getCheckout(
      { tripId: id, checkoutId },
      {
        conversationId: sp.get("conversationId") ?? undefined,
        cursor: sp.get("cursor") ?? undefined,
        mockState: mockState && STATUSES.includes(mockState) ? mockState : undefined,
        snapshot: undefined,
      },
    );
    return NextResponse.json(res);
  } catch (e) {
    return jsonError(e);
  }
}
