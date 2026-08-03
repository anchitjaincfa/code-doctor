import { z } from "zod";
import { NextResponse } from "next/server";
import { runLiveHttpObservation } from "@/lib/integration";
import { apiError, parseJson } from "@/lib/http/api";

export const runtime = "nodejs";
export const maxDuration = 10;

const schema = z.object({ url: z.string().min(1).max(2_048) }).strict();

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const input = await parseJson(request, schema);
    return NextResponse.json(await runLiveHttpObservation(input.url));
  } catch (error) {
    return apiError(error);
  }
}
