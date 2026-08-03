import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CheckPage from "@/app/check/page";

const secret = "AKIAABCDEFGHIJKLMNOP";
const evidence = {
  summary: "High-confidence credential shape was masked.",
  fingerprint: "sha256:7b7e6d",
  recipe: {
    source: "RESPONSE_BODY",
    selector: "high-confidence credential shape",
    transformation: "masked and fingerprinted",
  },
  redaction: "MASKED",
  observedAt: "2026-08-03T12:00:00.000Z",
  expiresAt: "2026-08-04T12:00:00.000Z",
  catalogVersion: "1.0",
  freshness: "CURRENT",
};

const completeResponse = {
  ok: true,
  run: {
    subject: "pasted-response.invalid",
    state: "COMPLETED",
    stateChangedAt: "2026-08-03T12:00:00.000Z",
    provenance: { kind: "REAL", acquisition: "USER_SUPPLIED" },
  },
  catalog: { version: "1.0", size: 22 },
  result: {
    headline: "The bounded response observation recorded 1 condition for review.",
    complete: true,
    bounded: true,
    inputBytes: 240,
    claims: [
      {
        checkId: "INLINE_HYDRATION",
        state: "EXPOSED_CONFIRMED",
        check: {
          title: "Secret-shaped inline value",
          businessConsequence: "A privileged credential in public HTML can permit unauthorized access.",
          consequence: "CRITICAL",
        },
        evidence: [evidence],
        limitation: "Only the supplied response body was examined.",
      },
      {
        checkId: "DATABASE_ROW_POLICIES",
        state: "UNVERIFIABLE_WITHOUT",
        check: {
          title: "Database row policies",
          businessConsequence: "Missing row-level rules can expose many customers' records.",
          consequence: "CRITICAL",
        },
        evidence: [],
        limitation: "Requires read-only database policy configuration.",
      },
      {
        checkId: "X_CONTENT_TYPE_OPTIONS",
        state: "NOT_OBSERVED",
        check: {
          title: "MIME sniffing control missing",
          businessConsequence: "A browser may infer a different response type.",
          consequence: "MODERATE",
        },
        evidence: [{ ...evidence, summary: "The named response header was observed.", redaction: "METADATA_ONLY" }],
        limitation: "Bounded to one response.",
      },
    ],
    coverage: {
      catalogSize: 22,
      excludedWithEvidence: 0,
      denominator: 22,
      observed: 13,
      unknown: 9,
    },
    trust: {
      noCertification: "This bounded observation is not a certification or penetration test.",
      unknownLead: "High-consequence areas outside this observation remain unknown.",
    },
  },
};

const incompleteResponse = {
  ...completeResponse,
  run: { ...completeResponse.run, state: "INCONCLUSIVE" },
  result: {
    ...completeResponse.result,
    headline: "The observation did not complete. No absence claim was produced.",
    complete: false,
    claims: [{
      checkId: "CSP",
      state: "INCONCLUSIVE",
      check: {
        title: "Content policy missing or permissive",
        businessConsequence: "Browser injection paths may have fewer constraints.",
        consequence: "HIGH",
      },
      evidence: [],
      limitation: "Acquisition completeness was not proven.",
    }],
    coverage: {
      catalogSize: 22,
      excludedWithEvidence: 0,
      denominator: 22,
      observed: 0,
      unknown: 22,
    },
  },
};

function ok(body: unknown) {
  return { ok: true, json: async () => body };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("functional public response check", () => {
  it("makes no request before an explicit action, including mode changes", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<CheckPage />);

    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Authorized range" }));
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Paste a response" }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByText(/Nothing is sent until you explicitly start a check/i)).toBeInTheDocument();
    expect(document.getElementById("check-result")).toBeEmptyDOMElement();
  });

  it("parses raw paste input, preserves repeated headers, and calls only /api/analyze", async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok(completeResponse));
    vi.stubGlobal("fetch", fetchMock);
    render(<CheckPage />);

    fireEvent.change(screen.getByLabelText(/Raw HTTP status/i), {
      target: {
        value: `HTTP/1.1 200 OK\r\nSet-Cookie: first=1; HttpOnly\r\nset-cookie: second=2; Secure\r\nX-Test: yes\r\n\r\n<script>${secret}</script>`,
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analyze supplied response" }));

    expect(await screen.findByRole("heading", { name: completeResponse.result.headline })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [endpoint, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(endpoint).toBe("/api/analyze");
    const body = JSON.parse(String(options.body));
    expect(body).toEqual({
      url: "https://pasted-response.invalid/",
      status: 200,
      headers: {
        "set-cookie": ["first=1; HttpOnly", "second=2; Secure"],
        "x-test": ["yes"],
      },
      body: `<script>${secret}</script>`,
    });
  });

  it("calls /api/scan with only the exact consented target", async () => {
    const liveResponse = {
      ...completeResponse,
      run: {
        ...completeResponse.run,
        subject: "code-doctor-range.vercel.app",
        provenance: { kind: "REAL", acquisition: "AUTHORIZED_RANGE" },
      },
    };
    const fetchMock = vi.fn().mockResolvedValue(ok(liveResponse));
    vi.stubGlobal("fetch", fetchMock);
    render(<CheckPage />);

    fireEvent.click(screen.getByRole("button", { name: "Authorized range" }));
    expect(screen.queryByRole("textbox", { name: /target/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Inspect consented range" }));

    expect(await screen.findByRole("heading", { name: liveResponse.result.headline })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/scan",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ url: "https://code-doctor-range.vercel.app/" }),
      }),
    );
  });

  it("renders real unknowns before observations and never emits the submitted raw secret in the result", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(ok(completeResponse)));
    render(<CheckPage />);
    fireEvent.change(screen.getByLabelText(/Raw HTTP status/i), {
      target: { value: `HTTP/1.1 200 OK\n\n<script>${secret}</script>` },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analyze supplied response" }));
    const resultHeading = await screen.findByRole("heading", { name: completeResponse.result.headline });
    const result = resultHeading.closest(".real-result");
    expect(result).not.toBeNull();

    const unknowns = within(result as HTMLElement).getByRole("heading", {
      name: "High-consequence unknowns and inconclusive checks",
    });
    const observations = within(result as HTMLElement).getByRole("heading", {
      name: "What the response checks returned",
    });
    expect(unknowns.compareDocumentPosition(observations) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(result as HTMLElement).getByText("Database row policies")).toBeInTheDocument();
    expect(within(result as HTMLElement).getByText("Secret-shaped inline value")).toBeInTheDocument();
    expect(within(result as HTMLElement).getAllByText("sha256:7b7e6d").length).toBeGreaterThan(0);
    expect(result?.textContent).not.toContain(secret);
    expect(within(result as HTMLElement).getByText(/No signed record was created/i)).toBeInTheDocument();
    expect(within(result as HTMLElement).queryByText(/all clear|application is safe/i)).not.toBeInTheDocument();
  });

  it("makes an incomplete result visibly INCONCLUSIVE and renders no reassuring absence state", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(ok(incompleteResponse)));
    render(<CheckPage />);
    fireEvent.change(screen.getByLabelText(/Raw HTTP status/i), {
      target: { value: "HTTP/1.1 200 OK\n\nbody" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analyze supplied response" }));

    expect(await screen.findByRole("heading", { name: /INCONCLUSIVE — The observation did not complete/i }))
      .toBeInTheDocument();
    expect(screen.getByText(/No reassuring absence claim was produced/i)).toBeInTheDocument();
    expect(screen.queryByText("Condition not observed")).not.toBeInTheDocument();
  });

  it("clears prior claims on an API refusal and supports a truthful retry", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(ok(completeResponse))
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          ok: false,
          error: { code: "INVALID_INPUT", disposition: "REFUSED", message: "Request did not match the API contract." },
        }),
      })
      .mockResolvedValueOnce(ok(completeResponse));
    vi.stubGlobal("fetch", fetchMock);
    render(<CheckPage />);
    fireEvent.change(screen.getByLabelText(/Raw HTTP status/i), {
      target: { value: "HTTP/1.1 200 OK\n\nbody" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Analyze supplied response" }));
    expect(await screen.findByRole("heading", { name: completeResponse.result.headline })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Analyze supplied response" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/did not match the API contract/i);
    expect(screen.queryByRole("heading", { name: completeResponse.result.headline })).not.toBeInTheDocument();
    expect(screen.queryByText("Database row policies")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Analyze supplied response" }));
    expect(await screen.findByRole("heading", { name: completeResponse.result.headline })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("keeps the submit control focused and announces loading without a premature result", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => undefined)));
    render(<CheckPage />);
    fireEvent.change(screen.getByLabelText(/Raw HTTP status/i), {
      target: { value: "HTTP/1.1 200 OK\n\nbody" },
    });
    const button = screen.getByRole("button", { name: "Analyze supplied response" });
    button.focus();
    fireEvent.click(button);

    const loadingButton = screen.getByRole("button", { name: "Analyzing…" });
    expect(loadingButton).toHaveFocus();
    expect(loadingButton).toHaveAttribute("aria-disabled", "true");
    expect(loadingButton).not.toBeDisabled();
    fireEvent.click(loadingButton);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Analyzing the supplied response…")).toBeInTheDocument();
    expect(document.querySelector(".real-result")).not.toBeInTheDocument();
  });

  it("treats a malformed successful API payload as an error with no rendered claims", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(ok({
      ok: true,
      run: true,
      catalog: true,
      result: { bounded: true, complete: true, claims: [] },
    })));
    render(<CheckPage />);
    fireEvent.change(screen.getByLabelText(/Raw HTTP status/i), {
      target: { value: "HTTP/1.1 200 OK\n\nbody" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analyze supplied response" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/failed without producing a result/i);
    expect(document.querySelector(".real-result")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Coverage summary")).not.toBeInTheDocument();
  });

  it("refuses malformed input before fetch and renders no claims or coverage", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<CheckPage />);
    fireEvent.change(screen.getByLabelText(/Raw HTTP status/i), { target: { value: "not HTTP" } });
    fireEvent.click(screen.getByRole("button", { name: "Analyze supplied response" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/must be an HTTP status line/i);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(document.querySelector(".real-result")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Coverage summary")).not.toBeInTheDocument();
  });
});
