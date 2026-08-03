import { ArrowDown, FileCheck2, ScanSearch } from "lucide-react";
import { ButtonLink, EvidenceTimeline } from "@/components/ui";

export default function Home() {
  return (
    <main id="main-content">
      <section className="hero shell">
        <div className="hero-copy">
          <p className="eyebrow">A bounded public-response examination</p>
          <h1>Know what the outside can see.</h1>
          <p className="lede">Code Doctor examines one response you supply or one exact consented range target, shows only returned evidence, and puts consequential unknowns first.</p>
          <div className="button-row"><ButtonLink href="/check">Inspect a response</ButtonLink><ButtonLink href="/tour" variant="quiet">Take the illustrative tour</ButtonLink></div>
        </div>
        <aside className="hero-note" aria-label="What the check includes">
          <span className="note-number">01 / 03</span><p className="eyebrow">The examination boundary</p>
          <h2>One surface. Named checks. No sweeping verdict.</h2>
          <ul className="clean-list">
            <li><ScanSearch aria-hidden="true" /> Supplied response or exact consented range</li>
            <li><FileCheck2 aria-hidden="true" /> Redacted, reproducible evidence</li>
            <li><ArrowDown aria-hidden="true" /> Unknown areas before observations</li>
          </ul>
        </aside>
      </section>
      <section className="principles-band"><div className="shell split-heading"><p className="eyebrow">The compact</p><h2>Every claim carries its boundary.</h2><p>Failure never becomes a reassuring result. A stale observation never masquerades as current. A check that cannot see something says so plainly.</p></div></section>
      <section className="shell process-section">
        <div className="section-heading"><p className="eyebrow">How it works</p><h2>A bounded path from response to evidence.</h2></div>
        <EvidenceTimeline items={[
          { label: "01 · Choose the boundary", detail: "Paste one raw HTTP response, or select the one exact target that consented to live inspection." },
          { label: "02 · Run named checks", detail: "A deterministic catalog examines only the acquired response. It does not crawl, submit forms, or guess paths." },
          { label: "03 · Read unknowns first", detail: "Configuration, data access, repository history, and authenticated behavior remain visible as limits." },
          { label: "04 · Read the evidence", detail: "Catalog version, observation time, redaction, recipe, freshness, and limitations travel with each returned result." },
        ]} />
      </section>
      <section className="shell closing-callout"><p className="eyebrow">Start with what you have</p><h2>Inspect one response. Read the evidence and its edges.</h2><ButtonLink href="/check" variant="paper">Begin a check</ButtonLink></section>
    </main>
  );
}
