import { NextResponse } from "next/server";
import { getAdapter } from "@/lib/wonderful/adapter";
import { forceMock } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/wonderful/status — which adapter is active and whether live mode is configured.
 * Never returns the API key or agent id, only booleans.
 */
export async function GET(req: Request) {
  const adapter = getAdapter({ forceMock: forceMock(req) });
  const s = adapter.status();
  return NextResponse.json({
    mode: s.mode,
    configured: s.configured,
    hasApiKey: s.hasApiKey,
    hasAgentId: s.hasAgentId,
    apiUrl: s.apiUrl,
    skills: s.skills,
    missing: s.missing,
    message: s.message,
    canFallbackToMock: process.env.NODE_ENV !== "production",
    supabase: !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  });
}
