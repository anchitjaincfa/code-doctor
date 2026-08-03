import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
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

describe("independent verifier", () => {
  it("renders exactly four API verdicts without an aggregate safety verdict", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => verificationResponse }));
    const { container } = render(<VerifierClient />);
    fireEvent.change(screen.getByLabelText("Signed Code Doctor record"), {
      target: { value: '{"manifest":{},"integrity":{},"signature":{}}' },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify record" }));

    expect(await screen.findByRole("heading", { name: "Verification result" })).toBeInTheDocument();
    expect(container.querySelectorAll(".verification-verdict")).toHaveLength(4);
    expect(screen.getByText(/Revocation is not supported/i)).toBeInTheDocument();
    expect(screen.queryByText(/^Application is safe[.!]?$/i)).not.toBeInTheDocument();
  });
});

describe("illustrative tour", () => {
  it("orders unknowns before observations, marks every card, and offers no export path", () => {
    const { container } = render(<TourPage />);
    const unknowns = screen.getByRole("heading", { name: "High-consequence unknowns" });
    const observed = screen.getByRole("heading", { name: "What the supplied response showed" });
    expect(unknowns.compareDocumentPosition(observed) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    for (const card of Array.from(container.querySelectorAll(".tour-card"))) {
      expect(within(card as HTMLElement).getByText(/Illustrative tour · not a live result/i)).toBeInTheDocument();
    }
    expect(screen.getAllByText("No illustrative records")).toHaveLength(3);
    expect(screen.getAllByText(/example\.invalid/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/reserved fixture illustrating the state and evidence vocabulary/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /export|share|download|copy|print/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /export|share|download|copy|print/i })).not.toBeInTheDocument();
  });
});

describe("navigation and operator routes", () => {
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

  it("uses the published operator email and no reserved placeholder", () => {
    const { rerender } = render(<SiteFooter />);
    expect(screen.getByRole("link", { name: "Contact the operator" }))
      .toHaveAttribute("href", "mailto:anchit.jain@berkeley.edu");
    rerender(<SecurityPage />);
    expect(screen.getByRole("link", { name: "anchit.jain@berkeley.edu" }))
      .toHaveAttribute("href", "mailto:anchit.jain@berkeley.edu");
    expect(document.body.textContent).not.toMatch(/codedoctor\.example/i);
  });
});

describe("shipped feature-state copy", () => {
  it("describes functional paste/range behavior while keeping broader capabilities planned", () => {
    const { rerender } = render(<Home />);
    expect(screen.getByText(/examines one response you supply or one exact consented range target/i))
      .toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Inspect a response" })).toBeInTheDocument();

    rerender(<PricingPage />);
    expect(screen.getByText("Pasted-response analysis")).toBeInTheDocument();
    expect(screen.getByText("One consented live range target")).toBeInTheDocument();
    expect(screen.getByText("Demonstrated domain-control acquisition")).toBeInTheDocument();
    expect(screen.getByText(/No durable history or signed-record minting/i)).toBeInTheDocument();

    rerender(<SecurityPage />);
    expect(screen.getByText(/analyzes only supplied response text/i)).toBeInTheDocument();
    expect(screen.getByText(/mints no signed record/i)).toBeInTheDocument();

    rerender(<MethodologyPage />);
    expect(screen.getByText(`Methodology · public-response catalog v${CATALOG_VERSION}`)).toBeInTheDocument();
    expect(screen.getByText(/Demonstrated domain-control acquisition remains planned/i)).toBeInTheDocument();
  });
});

describe("commercial separation copy", () => {
  it("discloses flat per-application incentives", () => {
    render(<PricingPage />);
    expect(screen.getByText(/Pay for the examination, never the finding/i)).toBeInTheDocument();
    expect(screen.getByText(/Code Doctor does not charge per finding/i)).toBeInTheDocument();
  });
});
