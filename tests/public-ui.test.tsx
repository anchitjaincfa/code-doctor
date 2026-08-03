import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CheckPage from "@/app/check/page";
import VerifierClient from "@/app/verify/verifier-client";
import TourPage from "@/app/tour/page";
import PricingPage from "@/app/pricing/page";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import SecurityPage from "@/app/security/page";
import MethodologyPage from "@/app/methodology/page";
import Home from "@/app/page";
import { CATALOG_VERSION } from "@/lib/catalog";

const verificationResponse = {
  ok: true,
  verification: {
    integrity: { status: "PASS", reason: "Digest matched." },
    signatureAndKey: { status: "INCONCLUSIVE", reason: "Key history unavailable." },
    freshness: { status: "FAIL", reason: "Record expired." },
    subjectAuthorization: { status: "PASS", reason: "Proof was recorded." },
    caveat: "A valid signature proves artifact origin and integrity, not application security. Revocation is not supported.",
  },
};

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

  it("keeps both mode controls keyboard-reachable and cannot manufacture a range result", () => {
    render(<CheckPage />);
    const pasteMode = screen.getByRole("button", { name: "Paste a response" });
    const rangeMode = screen.getByRole("button", { name: "Authorized range" });
    expect(pasteMode).not.toHaveAttribute("tabindex", "-1");
    expect(rangeMode).not.toHaveAttribute("tabindex", "-1");

    fireEvent.click(rangeMode);
    expect(screen.getByText("https://code-doctor-range.vercel.app")).toBeInTheDocument();
    expect(screen.getByText(/No network request was made/i)).toBeInTheDocument();
    expect(screen.getByText(/cannot create a range observation or result/i)).toBeInTheDocument();
    expect(screen.getByText("TARGET_NOT_AUTHORIZED")).toBeInTheDocument();
    expect(screen.queryByText("No illustrative records")).not.toBeInTheDocument();
    expect(screen.queryByText("Exposed — confirmed")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /We looked at one thing:/i })).not.toBeInTheDocument();
  });
});

describe("independent verifier", () => {
  it("renders exactly four API verdicts without an aggregate safety verdict", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => verificationResponse,
    });
    vi.stubGlobal("fetch", fetchMock);
    const { container } = render(<VerifierClient />);

    fireEvent.change(screen.getByLabelText("Signed Code Doctor record"), {
      target: { value: '{"manifest":{},"integrity":{},"signature":{}}' },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify record" }));

    expect(await screen.findByRole("heading", { name: "Verification result" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/verify", expect.objectContaining({ method: "POST" }));
    expect(container.querySelectorAll(".verification-verdict")).toHaveLength(4);
    expect(screen.getAllByText("PASS")).toHaveLength(2);
    expect(screen.getByText("FAIL")).toBeInTheDocument();
    expect(screen.getByText("INCONCLUSIVE")).toBeInTheDocument();
    expect(screen.getByText(/Revocation is not supported/i)).toBeInTheDocument();
    expect(screen.queryByText(/^Application is safe[.!]?$/i)).not.toBeInTheDocument();
  });

  it("keeps focusable submit semantics and announces the in-flight state", () => {
    const fetchMock = vi.fn(() => new Promise(() => undefined));
    vi.stubGlobal("fetch", fetchMock);
    render(<VerifierClient />);

    fireEvent.change(screen.getByLabelText("Signed Code Doctor record"), {
      target: { value: '{"manifest":{},"integrity":{},"signature":{}}' },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify record" }));

    const button = screen.getByRole("button", { name: "Verifying…" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toBeDisabled();
    expect(button.closest("form")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Verifying the record…")).toBeInTheDocument();
  });

  it("refuses malformed JSON before calling the API", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<VerifierClient />);

    fireEvent.change(screen.getByLabelText("Signed Code Doctor record"), { target: { value: "not json" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify record" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/must be valid JSON/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("surfaces a refused API response without retaining a result", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ ok: false, error: { message: "Request did not match the API contract." } }),
    }));
    const { container } = render(<VerifierClient />);
    fireEvent.change(screen.getByLabelText("Signed Code Doctor record"), {
      target: { value: '{"manifest":{},"integrity":{},"signature":{}}' },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify record" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/did not match the API contract/i);
    expect(container.querySelectorAll(".verification-verdict")).toHaveLength(0);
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
    expect(screen.getByText(/Analysis is not connected yet/i)).toBeInTheDocument();
    expect(screen.queryByText(/already represented in the public-response experience/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /export|share|download|copy|print/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /export|share|download|copy|print/i })).not.toBeInTheDocument();
  });
});

describe("mobile navigation and operator routes", () => {
  it("keeps every primary destination and CTA reachable at a 320px viewport", () => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 320 });
    render(<SiteHeader />);

    for (const [name, href] of [
      ["Check", "/check"],
      ["Methodology", "/methodology"],
      ["Pricing", "/pricing"],
      ["Security", "/security"],
      ["Verify", "/verify"],
      ["Begin a check", "/check"],
    ]) {
      const link = screen.getByRole("link", { name });
      expect(link).toHaveAttribute("href", href);
      expect(link).not.toHaveAttribute("aria-hidden", "true");
      expect(link).not.toHaveAttribute("tabindex", "-1");
    }
  });

  it("uses the operator email already published by the range fixture and no reserved placeholders", () => {
    const { rerender } = render(<SiteFooter />);
    expect(screen.getByRole("link", { name: "Contact the operator" })).toHaveAttribute(
      "href",
      "mailto:anchit.jain@berkeley.edu",
    );
    expect(document.body.textContent).not.toMatch(/codedoctor\.example/i);

    rerender(<SecurityPage />);
    expect(screen.getByRole("link", { name: "anchit.jain@berkeley.edu" })).toHaveAttribute(
      "href",
      "mailto:anchit.jain@berkeley.edu",
    );
    expect(document.body.textContent).not.toMatch(/codedoctor\.example/i);
  });
});

describe("public feature-state copy", () => {
  it("labels analysis as unconnected everywhere and reads the catalog version from code", () => {
    const { rerender } = render(<Home />);
    expect(screen.getByText(/real analysis is being connected/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Review the check boundary" })).toBeInTheDocument();

    rerender(<PricingPage />);
    expect(screen.getByText(/analysis is not connected/i)).toBeInTheDocument();
    expect(screen.getByText("Public-response analysis · planned")).toBeInTheDocument();

    rerender(<SecurityPage />);
    expect(screen.getByText(/analysis is not connected yet/i)).toBeInTheDocument();

    rerender(<MethodologyPage />);
    expect(screen.getByText(`Methodology · public-response catalog v${CATALOG_VERSION}`)).toBeInTheDocument();
    expect(screen.getByText(/Demonstrated domain-control acquisition remains planned/i)).toBeInTheDocument();
    expect(screen.getByText(/public check is not connected to it yet/i)).toBeInTheDocument();
  });
});

describe("commercial separation copy", () => {
  it("discloses flat per-application incentives", () => {
    render(<PricingPage />);
    expect(screen.getByText(/Pay for the examination, never the finding/i)).toBeInTheDocument();
    expect(screen.getByText(/Code Doctor does not charge per finding/i)).toBeInTheDocument();
  });
});
