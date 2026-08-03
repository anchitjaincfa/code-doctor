import { ArrowDown, FileCheck2, ScanSearch } from "lucide-react";
import { ButtonLink, EvidenceTimeline } from "@/components/ui";

export default function Home() {
  return (
    <main id="main-content">
      <section className="hero shell">
        <div className="hero-copy">
          <p className="eyebrow">A public-response examination</p>
          <h1>Know what the outside can see.</h1>
          <p className="lede">Code Doctor examines one bounded public response, shows the evidence it observed, and puts the consequential unknowns first.</p>
          <div className="button-row"><ButtonLink href="/check">Inspect a response</ButtonLink><ButtonLink href="/tour" variant="quiet">Take the illustrative tour</ButtonLink></div>
        </div>
        <aside className="hero-note" aria-label="What the check includes">
          <span className="note-number">01 / 03</span><p className="eyebrow">The examination note</p>
          <h2>One surface. Named checks. No sweeping verdict.</h2>
          <ul className="clean-list">
            <li><ScanSearch aria-hidden="true" /> Response headers and supplied HTML</li>
            <li><FileCheck2 aria-hidden="true" /> Redacted, reproducible evidence</li>
            <li><ArrowDown aria-hidden="true" /> Unknown areas shown before observations</li>
          </ul>
        </aside>
      </section>
      <section className="principles-band"><div className="shell split-heading"><p className="eyebrow">The compact</p><h2>Every claim carries its boundary with it.</h2><p>Failure never becomes a reassuring result. A stale observation never masquerades as current. A check that cannot see something says so plainly.</p></div></section>
      <section className="shell process-section">
        <div className="section-heading"><p className="eyebrow">How it works</p><h2>A short path from response to evidence.</h2></div>
        <EvidenceTimeline items={[
          { label: "01 · Choose the boundary", detail: "Paste a public response, or select a target that has explicitly authorized inspection." },
          { label: "02 · Run the named checks", detail: "A deterministic catalog examines what was supplied. It does not crawl, submit forms, or guess paths." },
          { label: "03 · Read unknowns first", detail: "Configuration, data access, repository history, and authenticated behavior remain visible as limits." },
          { label: "04 · Keep the record honest", detail: "Method version, observation time, evidence recipe, and freshness travel with the result." },
        ]} />
      </section>
      <section className="shell closing-callout"><p className="eyebrow">Start with what you have</p><h2>Paste a response. See the evidence and its edges.</h2><ButtonLink href="/check" variant="paper">Begin a check</ButtonLink></section>
    </main>
  );
}
