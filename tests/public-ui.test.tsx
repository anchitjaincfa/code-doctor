import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CheckPage from "@/app/check/page";
import VerifierClient from "@/app/verify/verifier-client";
import TourPage from "@/app/tour/page";
import PricingPage from "@/app/pricing/page";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("public check truthfulness", () => {
  it("cannot manufacture a claim from staged response text", () => {
    render(<CheckPage />);
    fireEvent.change(screen.getByLabelText("Response headers and optional HTML"), {
      target: { value: "HTTP/1.1 200 OK\nServer: Example" },
    });

    expect(screen.getByLabelText("Response headers and optional HTML")).toHaveValue(
      "HTTP/1.1 200 OK\nServer: Example",
    );
    expect(screen.getByText(/No analysis has run/i)).toBeInTheDocument();
    expect(screen.getByText(/cannot create a claim, finding, coverage count, or signed record/i)).toBeInTheDocument();
    expect(screen.queryByText("Exposed — confirmed")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "High-consequence unknowns" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "What the supplied response showed" })).not.toBeInTheDocument();
  });

  it("cannot manufacture a range result without acquisition", () => {
    render(<CheckPage />);
    fireEvent.click(screen.getByRole("tab", { name: "Authorized range" }));

    expect(screen.getByText("https://code-doctor-range.vercel.app")).toBeInTheDocument();
    expect(screen.getByText(/No network request was made/i)).toBeInTheDocument();
    expect(screen.getByText(/cannot create a range observation or result/i)).toBeInTheDocument();
    expect(screen.getByText("TARGET_NOT_AUTHORIZED")).toBeInTheDocument();
    expect(screen.queryByText("Exposed — confirmed")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /We looked at one thing:/i })).not.toBeInTheDocument();
  });
});

describe("independent verifier", () => {
  it("renders the API's four verdicts separately without an overall safety claim", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        verification: {
          integrity: { status: "PASS", reason: "Digest matched." },
          signatureAndKey: { status: "INCONCLUSIVE", reason: "Key history unavailable." },
          freshness: { status: "FAIL", reason: "Record expired." },
          subjectAuthorization: { status: "PASS", reason: "Proof was recorded." },
          caveat: "A valid signature proves artifact origin and integrity, not application security. Revocation is not supported.",
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<VerifierClient />);

    fireEvent.change(screen.getByLabelText("Signed Code Doctor record"), {
      target: { value: '{"manifest":{},"integrity":{},"signature":{}}' },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify record" }));

    expect(await screen.findByRole("heading", { name: "Verification result" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/verify",
      expect.objectContaining({ method: "POST" }),
    );
    expect(screen.getAllByText("PASS")).toHaveLength(2);
    expect(screen.getByText("FAIL")).toBeInTheDocument();
    expect(screen.getByText("INCONCLUSIVE")).toBeInTheDocument();
    expect(screen.getByText(/Revocation is not supported/i)).toBeInTheDocument();
    expect(screen.queryByText(/^Application is safe[.!]?$/i)).not.toBeInTheDocument();
  });

  it("refuses malformed JSON before calling the API", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<VerifierClient />);

    fireEvent.change(screen.getByLabelText("Signed Code Doctor record"), {
      target: { value: "not json" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify record" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/must be valid JSON/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("illustrative tour", () => {
  it("orders unknowns before observations, marks every card, and offers no export path", () => {
    const { container } = render(<TourPage />);
    const unknowns = screen.getByRole("heading", { name: "High-consequence unknowns" });
    const observed = screen.getByRole("heading", { name: "What the supplied response showed" });
    expect(unknowns.compareDocumentPosition(observed) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const cards = Array.from(container.querySelectorAll(".tour-card"));
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect(within(card as HTMLElement).getByText(/Illustrative tour · not a live result/i)).toBeInTheDocument();
    }
    expect(screen.getAllByText("No illustrative records")).toHaveLength(3);
    expect(screen.getAllByText(/example\.invalid/i).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /export|share|download|copy|print/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /export|share|download|copy|print/i })).not.toBeInTheDocument();
  });
});

describe("commercial separation copy", () => {
  it("discloses flat per-application incentives", () => {
    render(<PricingPage />);
    expect(screen.getByText(/Pay for the examination, never the finding/i)).toBeInTheDocument();
    expect(screen.getByText(/Code Doctor does not charge per finding/i)).toBeInTheDocument();
  });
});
