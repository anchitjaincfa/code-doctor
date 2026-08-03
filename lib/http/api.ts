import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { AcquisitionFailure } from "@/lib/acquisition/types";

export async function parseJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    throw new AcquisitionFailure("INVALID_INPUT", "Request body must be valid JSON.", "REFUSED");
  }
  return schema.parse(input);
}

export function apiError(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INVALID_INPUT",
          disposition: "REFUSED",
          message: "Request did not match the API contract.",
          issues: error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
        },
      },
      { status: 400 },
    );
  }
  if (error instanceof AcquisitionFailure) {
    const status = error.disposition === "REFUSED"
      ? error.code === "INVALID_INPUT" ? 400 : 403
      : error.code === "TIME_BUDGET_EXCEEDED" ? 504 : 422;
    return NextResponse.json(
      { ok: false, error: { code: error.code, disposition: error.disposition, message: error.message } },
      { status },
    );
  }
  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        disposition: "FAILED",
        message: "The request failed without producing a security claim.",
      },
    },
    { status: 500 },
  );
}
