import { NextResponse } from "next/server";
import { WonderfulError } from "@/lib/wonderful/client";
import { MockNotFoundError } from "@/lib/wonderful/mock/api";

export function jsonError(e: unknown) {
  if (e instanceof WonderfulError) {
    return NextResponse.json(
      { error: { code: e.code, message: e.message, hint: e.hint } },
      { status: e.status >= 400 && e.status < 600 ? e.status : 502 },
    );
  }
  if (e instanceof MockNotFoundError) {
    return NextResponse.json({ error: { code: "not_found", message: e.message } }, { status: 404 });
  }
  const message = e instanceof Error ? e.message : "Unexpected server error";
  return NextResponse.json({ error: { code: "bad_request", message } }, { status: 400 });
}

export function forceMock(req: Request): boolean {
  return req.headers.get("x-travello-force-mock") === "1";
}
