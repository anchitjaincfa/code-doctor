import { describe, expect, it, vi } from "vitest";
import {
  AcquisitionFailure,
  type CapturedResponse,
} from "../acquisition";
import {
  capturedResponseToHttpObservation,
  ObservationRunFailure,
  runLiveHttpObservation,
  runPastedHttpObservation,
} from "./http-observation";

const observedAt = "2026-08-03T05:00:00.000Z";
const now = () => new Date(observedAt);
const allowlistedUrl = "https://code-doctor-range.vercel.app/";

function liveCapture(overrides: Partial<CapturedResponse> = {}): CapturedResponse {
  return {
    provenance: "allowlisted-live",
    requestedUrl: allowlistedUrl,
    finalUrl: allowlistedUrl,
    status: 200,
    headers: {
      "strict-transport-security": ["max-age=31536000"],
      "content-security-policy": ["default-src 'self'"],
      "x-frame-options": ["DENY"],
      "x-content-type-options": ["nosniff"],
      "referrer-policy": ["no-referrer"],
      "permissions-policy": ["camera=(), microphone=()"],
      "content-length": ["31"],
    },
    body: "<html><body>range</body></html>",
    observedAt,
    redirects: [],
    bytesRead: 31,
    ...overrides,
  };
}

describe("HTTP observation integration", () => {
  it("adapts only a complete captured response into a complete analyzer input", () => {
    expect(capturedResponseToHttpObservation(liveCapture())).toMatchObject({
      initialUrl: allowlistedUrl,
      finalUrl: allowlistedUrl,
      status: 200,
      bodyAvailable: true,
      observationComplete: true,
      truncated: false,
      observedAt,
    });
  });

  it("turns a pasted response into renderable, redacted claims and coverage", () => {
    const secret = "AKIAABCDEFGHIJKLMNOP";
    const response = runPastedHttpObservation(
      {
        url: "https://owner.example.com/",
        status: 200,
        headers: {
          "strict-transport-security": "max-age=31536000",
          "content-security-policy": "default-src 'self'",
          "x-frame-options": "DENY",
          "x-content-type-options": "nosniff",
          "referrer-policy": "no-referrer",
          "permissions-policy": "camera=()",
        },
        body: "<script>const credential='" + secret + "'</script>",
      },
      { now, idFactory: () => "paste-run" },
    );

    expect(response.run).toMatchObject({
      id: "paste-run",
      state: "COMPLETED",
      provenance: { kind: "REAL", acquisition: "USER_SUPPLIED" },
    });
    expect(response.catalog).toMatchObject({ version: "1.0", size: 22 });
    expect(response.result.claims).toHaveLength(22);
    expect(response.result.coverage.catalogSize).toBe(22);
    expect(response.result.claims.find((claim) => claim.checkId === "INLINE_HYDRATION"))
      .toMatchObject({
        state: "EXPOSED_CONFIRMED",
        check: { consequence: "CRITICAL" },
        evidence: [{ redaction: "MASKED", freshness: "CURRENT" }],
      });
    expect(JSON.stringify(response)).not.toContain(secret);
  });

  it("keeps a reserved pasted source URL as acquisition context without minting a reserved real subject", () => {
    const response = runPastedHttpObservation(
      {
        url: "https://pasted-response.invalid/",
        status: 200,
        headers: { "x-content-type-options": ["nosniff"] },
        body: "<html><body>pasted response</body></html>",
      },
      { now, idFactory: () => "placeholder-paste-run" },
    );

    expect(response.run).toMatchObject({
      id: "placeholder-paste-run",
      subject: "user-supplied-response",
      provenance: {
        kind: "REAL",
        acquisition: "USER_SUPPLIED",
        authorizedSubject: "user-supplied-response",
      },
    });
    expect(response.acquisition).toMatchObject({
      provenance: "pasted-response",
      scope: {
        requestedUrl: "https://pasted-response.invalid/",
        finalUrl: "https://pasted-response.invalid/",
      },
    });
  });

  it("pre-authorizes the committed live target and uses only the controlled capture", async () => {
    const captureLive = vi.fn(async () => liveCapture());
    const response = await runLiveHttpObservation(allowlistedUrl, {
      now,
      idFactory: () => "live-run",
      captureLive,
    });

    expect(captureLive).toHaveBeenCalledOnce();
    expect(response.run).toMatchObject({
      id: "live-run",
      subject: "code-doctor-range.vercel.app",
      state: "COMPLETED",
      provenance: {
        kind: "REAL",
        acquisition: "AUTHORIZED_RANGE",
        authorizationRecord: "committed-live-target:code-doctor-range.vercel.app:443",
      },
    });
    expect(response.result.complete).toBe(true);
  });

  it("keeps a live body inconclusive when transport completeness is not provable", async () => {
    const complete = liveCapture();
    const headers = Object.fromEntries(
      Object.entries(complete.headers).filter(([name]) => name !== "content-length"),
    );
    const captureLive = vi.fn(async () => liveCapture({ headers }));
    const response = await runLiveHttpObservation(allowlistedUrl, {
      now,
      idFactory: () => "unknown-completeness",
      captureLive,
    });

    expect(response.run.state).toBe("INCONCLUSIVE");
    expect(response.result.complete).toBe(false);
    expect(response.result.claims.some((claim) => claim.state === "NOT_OBSERVED")).toBe(false);
    expect(response.result.headline).toContain("did not complete");
  });

  it("refuses an arbitrary live target before capture and before a run exists", async () => {
    const captureLive = vi.fn(async () => liveCapture());
    await expect(
      runLiveHttpObservation("https://example.com/", { now, captureLive }),
    ).rejects.toMatchObject({
      code: "TARGET_NOT_AUTHORIZED",
      disposition: "REFUSED",
    });
    expect(captureLive).not.toHaveBeenCalled();
  });

  it("terminalizes incomplete acquisition without invoking analysis or producing claims", async () => {
    const analyze = vi.fn();
    const captureLive = vi.fn(async () => {
      throw new AcquisitionFailure(
        "TIME_BUDGET_EXCEEDED",
        "Acquisition time budget exhausted.",
        "INCONCLUSIVE",
      );
    });

    try {
      await runLiveHttpObservation(allowlistedUrl, {
        now,
        idFactory: () => "incomplete-run",
        captureLive,
        analyze,
      });
      throw new Error("Expected the observation to fail.");
    } catch (error) {
      expect(error).toBeInstanceOf(ObservationRunFailure);
      expect(error).toMatchObject({
        run: { id: "incomplete-run", state: "INCONCLUSIVE" },
        failure: {
          code: "TIME_BUDGET_EXCEEDED",
          disposition: "INCONCLUSIVE",
        },
      });
      expect(analyze).not.toHaveBeenCalled();
      expect(JSON.stringify(error)).not.toContain("NOT_OBSERVED");
      expect(JSON.stringify(error)).not.toContain("claims");
    }
  });

  it("rejects a defensive truncated capture before analysis", async () => {
    const analyze = vi.fn();
    const captureLive = vi.fn(async () => ({
      ...liveCapture(),
      truncated: true,
    }) as CapturedResponse);

    await expect(
      runLiveHttpObservation(allowlistedUrl, {
        now,
        idFactory: () => "truncated-run",
        captureLive,
        analyze,
      }),
    ).rejects.toMatchObject({
      run: { state: "INCONCLUSIVE" },
      failure: { code: "RESPONSE_INVALID" },
    });
    expect(analyze).not.toHaveBeenCalled();
  });

  it("uses REFUSED for a policy refusal that occurs after execution begins", async () => {
    const captureLive = vi.fn(async () => {
      throw new AcquisitionFailure(
        "TARGET_NOT_AUTHORIZED",
        "A redirect left the committed allowlist.",
        "REFUSED",
      );
    });

    await expect(
      runLiveHttpObservation(allowlistedUrl, {
        now,
        idFactory: () => "redirect-refusal",
        captureLive,
      }),
    ).rejects.toMatchObject({
      run: { state: "REFUSED" },
      failure: { disposition: "REFUSED" },
    });
  });
});
