import { z } from "zod";
import { NextResponse } from "next/server";
import { capturePastedResponse, toPassiveObservation } from "@/lib/acquisition";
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
    const capture = capturePastedResponse(input);
    return NextResponse.json({ ok: true, observation: toPassiveObservation(capture) });
  } catch (error) {
    return apiError(error);
  }
}
