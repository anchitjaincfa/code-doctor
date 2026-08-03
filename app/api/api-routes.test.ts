import { describe, expect, it } from "vitest";
import { POST as analyzePost } from "./analyze/route";
import { POST as scanPost } from "./scan/route";

function jsonRequest(path: string, input: unknown): Request {
  return new Request("https://code-doctor.test" + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

describe("observation API routes", () => {
  it("returns the complete paste-analysis response contract without raw values", async () => {
    const rawCookie = "session=private-value; Path=/";
    const response = await analyzePost(jsonRequest("/api/analyze", {
      url: "https://owner.example.com/",
      status: 200,
      headers: {
        "set-cookie": rawCookie,
        "x-content-type-options": "nosniff",
      },
      body: "<html><body>owner response</body></html>",
    }));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      ok: true,
      run: {
        state: "COMPLETED",
        provenance: { kind: "REAL", acquisition: "USER_SUPPLIED" },
      },
      acquisition: {
        kind: "PASSIVE_RESPONSE_CAPTURE",
        provenance: "pasted-response",
      },
      catalog: { version: "1.0", size: 22 },
      result: {
        complete: true,
        bounded: true,
        coverage: { catalogSize: 22 },
        trust: {
          noCertification: expect.any(String),
          unknownLead: expect.any(String),
        },
      },
    });
    expect(payload.catalog.checks).toHaveLength(22);
    expect(payload.result.claims).toHaveLength(22);
    expect(payload.result.claims[0]).toEqual(expect.objectContaining({
      check: expect.objectContaining({ catalogVersion: "1.0" }),
      evidence: expect.any(Array),
    }));
    expect(JSON.stringify(payload)).not.toContain("private-value");
  });

  it("accepts array headers and a reserved placeholder as source context", async () => {
    const response = await analyzePost(jsonRequest("/api/analyze", {
      url: "https://playwright.invalid/",
      status: 200,
      headers: {
        "content-type": ["text/html"],
        "x-content-type-options": ["nosniff"],
      },
      body: "<html><title>Playwright</title></html>",
    }));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      ok: true,
      run: {
        subject: "user-supplied-response",
        provenance: {
          kind: "REAL",
          acquisition: "USER_SUPPLIED",
          authorizedSubject: "user-supplied-response",
        },
      },
      acquisition: {
        provenance: "pasted-response",
        scope: {
          requestedUrl: "https://playwright.invalid/",
          finalUrl: "https://playwright.invalid/",
        },
      },
      result: { bounded: true, claims: expect.any(Array) },
    });
    expect(payload.result.claims).toHaveLength(22);
  });

  it("refuses an arbitrary live target without a run or claim payload", async () => {
    const response = await scanPost(jsonRequest("/api/scan", {
      url: "https://example.com/",
    }));
    const payload = await response.json();

    expect(response.status).toBe(403);
    expect(payload).toEqual({
      ok: false,
      error: {
        code: "TARGET_NOT_AUTHORIZED",
        disposition: "REFUSED",
        message: "Live capture is limited to the committed consented-target allowlist.",
      },
    });
    expect(JSON.stringify(payload)).not.toContain("NOT_OBSERVED");
    expect(JSON.stringify(payload)).not.toContain("claims");
  });
});
