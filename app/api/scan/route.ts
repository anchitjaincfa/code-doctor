import { z } from "zod";
import { NextResponse } from "next/server";
import { captureAllowlistedResponse, toPassiveObservation } from "@/lib/acquisition";
import { apiError, parseJson } from "@/lib/http/api";

export const runtime = "nodejs";
export const maxDuration = 10;

const schema = z.object({ url: z.string().min(1).max(2_048) }).strict();

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const input = await parseJson(request, schema);
    const capture = await captureAllowlistedResponse(input.url);
    return NextResponse.json({ ok: true, observation: toPassiveObservation(capture) });
  } catch (error) {
    return apiError(error);
  }
}
