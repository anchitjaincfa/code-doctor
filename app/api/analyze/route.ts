import { z } from "zod";
import { NextResponse } from "next/server";
import { runPastedHttpObservation } from "@/lib/integration";
import { apiError, parseJson } from "@/lib/http/api";

export const runtime = "nodejs";

const schema = z.object({
  url: z.string().min(1).max(2_048),
  status: z.number().int().min(100).max(599),
  headers: z.record(z.string(), z.union([z.string(), z.array(z.string())])).default({}),
  body: z.string().max(1_048_576),
}).strict();

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const input = await parseJson(request, schema);
    return NextResponse.json(runPastedHttpObservation(input));
  } catch (error) {
    if (process.env.CI) {
      console.error(
        "[analyze-ci-diagnostic]",
        error instanceof Error ? `${error.name}: ${error.message}` : typeof error,
      );
    }
    return apiError(error);
  }
}
