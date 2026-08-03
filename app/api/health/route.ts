import { NextResponse } from "next/server";
import { COMMITTED_LIVE_TARGETS, DEFAULT_ACQUISITION_BUDGETS } from "@/lib/acquisition";

export const runtime = "nodejs";

export function GET(): NextResponse {
  return NextResponse.json(
    {
      ok: true,
      service: "code-doctor",
      status: "healthy",
      acquisition: {
        pasteResponse: true,
        arbitraryLiveTargets: false,
        authorizedLiveHosts: COMMITTED_LIVE_TARGETS.map((target) => target.hostname),
        budgets: DEFAULT_ACQUISITION_BUDGETS,
      },
      manifest: { algorithm: "Ed25519", maxAgeDays: 7, revocationSupported: false },
      now: new Date().toISOString(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
