import { NextResponse } from "next/server";
import { COMMITTED_LIVE_TARGETS, DEFAULT_ACQUISITION_BUDGETS } from "@/lib/acquisition";

export const runtime = "nodejs";

function deploymentCommitSha(): string | null {
  const candidate =
    process.env.CODE_DOCTOR_DEPLOYMENT_SHA ??
    process.env.VERCEL_GIT_COMMIT_SHA ??
    null;
  return candidate && /^[0-9a-f]{40}$/.test(candidate) ? candidate : null;
}

export function GET(): NextResponse {
  return NextResponse.json(
    {
      ok: true,
      service: "code-doctor",
      status: "healthy",
      deployment: { commitSha: deploymentCommitSha() },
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
