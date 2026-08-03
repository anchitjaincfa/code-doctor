import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";
import { ButtonLink } from "@/components/ui";

export const metadata: Metadata = { title: "Pricing" };

export default function PricingPage() {
  return (
    <main id="main-content" className="shell page-main">
      <header className="page-intro"><p className="eyebrow">Flat per-application pricing</p><h1>Pay for the examination, never the finding.</h1><p className="lede">The fee will not rise with finding count or consequence. Commerce cannot change which checks apply, how results are ordered, or what the methodology says.</p></header>
      <section className="pricing-grid">
        <article className="price-card"><p className="eyebrow">Public preview</p><h2>Current surface</h2><p className="price">$0 <span>/ application</span></p><ul className="feature-list"><li><Minus aria-hidden="true" /> Contract-only response staging; analysis is not connected</li><li><Check aria-hidden="true" /> Visibly labelled illustrative result tour</li><li><Check aria-hidden="true" /> Independent signed-record verifier</li><li><Minus aria-hidden="true" /> No durable inspection history</li></ul><ButtonLink href="/check">Review the check boundary</ButtonLink></article>
        <article className="price-card price-card-muted"><p className="eyebrow">Public-response analysis · planned</p><h2>Flat application examination</h2><p className="price">TBA <span>/ application</span></p><ul className="feature-list"><li><Check aria-hidden="true" /> Deterministic paste-response analysis</li><li><Check aria-hidden="true" /> Named checks and redacted evidence</li><li><Check aria-hidden="true" /> Consequential unknowns shown first</li><li><Minus aria-hidden="true" /> Never priced per finding</li></ul><span className="button button-disabled" aria-disabled="true">Planned</span></article>
      </section>
      <section className="incentive-disclosure"><p className="eyebrow">Incentive disclosure</p><h2>Diagnosis and repair are separate.</h2><p>Code Doctor does not charge per finding, per consequence level, or for making a result sound more urgent. The owner surface does not sell first-party repairs. If a future provider marketplace exists, relationships and fees will be disclosed at the point of choice and will never alter the diagnostic record.</p></section>
    </main>
  );
}
