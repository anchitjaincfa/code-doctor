import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CheckPage from "@/app/check/page";
import TourPage from "@/app/tour/page";
import PricingPage from "@/app/pricing/page";

describe("public result hierarchy", () => {
  it("places high-consequence unknowns before observations in the DOM", () => {
    render(<CheckPage />);
    fireEvent.click(screen.getByRole("button", { name: /inspect supplied text/i }));
    const unknowns = screen.getByRole("heading", { name: "High-consequence unknowns" });
    const observed = screen.getByRole("heading", { name: "What the supplied response showed" });
    expect(unknowns.compareDocumentPosition(observed) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getAllByText("Unknown with this check").length).toBeGreaterThan(0);
    expect(screen.getByText("Inconclusive")).toBeInTheDocument();
    expect(screen.getByText("Exposed — confirmed")).toBeInTheDocument();
  });

  it("starts the result headline with scope and includes explicit limits", () => {
    render(<CheckPage />);
    fireEvent.click(screen.getByRole("button", { name: /inspect supplied text/i }));
    expect(screen.getByRole("heading", { name: /We looked at one thing:/i })).toBeInTheDocument();
    expect(screen.getByText(/Most ways an application leaks customer data are invisible from outside/i)).toBeInTheDocument();
    expect(screen.queryByText(/all clear/i)).not.toBeInTheDocument();
  });
});

describe("illustrative tour", () => {
  it("marks every card and keeps roadmap capabilities empty", () => {
    const { container } = render(<TourPage />);
    const cards = Array.from(container.querySelectorAll(".tour-card"));
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect(within(card as HTMLElement).getByText(/Illustrative tour · not a live result/i)).toBeInTheDocument();
    }
    expect(screen.getAllByText("No illustrative records")).toHaveLength(3);
    expect(screen.getAllByText(/example\.invalid/i).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /export|share/i })).not.toBeInTheDocument();
    expect(container.querySelector(".tour-surface")).toBeInTheDocument();
  });
});

describe("commercial separation copy", () => {
  it("discloses flat per-application incentives", () => {
    render(<PricingPage />);
    expect(screen.getByText(/Pay for the examination, never the finding/i)).toBeInTheDocument();
    expect(screen.getByText(/Code Doctor does not charge per finding/i)).toBeInTheDocument();
  });
});
