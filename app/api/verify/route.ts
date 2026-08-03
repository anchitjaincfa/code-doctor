import { z } from "zod";
import { NextResponse } from "next/server";
import { apiError, parseJson } from "@/lib/http/api";
import { loadVerificationKeyHistory, verifyArtifact } from "@/lib/manifest";

export const runtime = "nodejs";

const artifactSchema = z.object({
  manifest: z.record(z.string(), z.unknown()),
  integrity: z.object({
    algorithm: z.literal("SHA-256"),
    digest: z.string().regex(/^[0-9a-f]{64}$/),
  }).strict(),
  signature: z.object({
    algorithm: z.literal("Ed25519"),
    kid: z.string().min(1).max(128),
    value: z.string().regex(/^[A-Za-z0-9_-]+$/),
  }).strict(),
}).strict();

const schema = z.object({ artifact: artifactSchema }).strict();

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const input = await parseJson(request, schema);
    return NextResponse.json({
      ok: true,
      verification: verifyArtifact(input.artifact, loadVerificationKeyHistory()),
    });
  } catch (error) {
    return apiError(error);
  }
}
