import { NextResponse } from "next/server";
import { loadVerificationKeyHistory } from "@/lib/manifest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(): NextResponse {
  return NextResponse.json(
    { ok: true, keyHistory: loadVerificationKeyHistory() },
    { headers: { "cache-control": "public, max-age=300, must-revalidate" } },
  );
}
