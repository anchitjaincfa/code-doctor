import { ArrowDown, FileCheck2, ScanSearch } from "lucide-react";
import { ButtonLink, EvidenceTimeline } from "@/components/ui";

export default function Home() {
  return (
    <main id="main-content">
      <section className="hero shell">
        <div className="hero-copy">
          <p className="eyebrow">Public-response examination · integration preview</p>
          <h1>Know what the outside can see.</h1>
          <p className="lede">Code Doctor is built to examine one bounded public response, show its evidence, and put consequential unknowns first. This preview exposes the input contract while real analysis is being connected.</p>
          <div className="button-row"><ButtonLink href="/check">Review the check boundary</ButtonLink><ButtonLink href="/tour" variant="quiet">Take the illustrative tour</ButtonLink></div>
        </div>
        <aside className="hero-note" aria-label="What the check contract includes">
          <span className="note-number">01 / 03</span><p className="eyebrow">The examination contract</p>
          <h2>One surface. Named checks. No sweeping verdict.</h2>
          <ul className="clean-list">
            <li><ScanSearch aria-hidden="true" /> Response headers and supplied HTML</li>
            <li><FileCheck2 aria-hidden="true" /> Redacted, reproducible evidence</li>
            <li><ArrowDown aria-hidden="true" /> Unknown areas shown before observations</li>
          </ul>
        </aside>
      </section>
      <section className="principles-band"><div className="shell split-heading"><p className="eyebrow">The compact</p><h2>Every claim must carry its boundary.</h2><p>Failure must never become a reassuring result. A stale observation must never masquerade as current. A check that cannot see something must say so plainly.</p></div></section>
      <section className="shell process-section">
        <div className="section-heading"><p className="eyebrow">Connected-check contract</p><h2>The intended path from response to evidence.</h2></div>
        <EvidenceTimeline items={[
          { label: "01 · Choose the boundary", detail: "Stage a public response, or review the one exact target reserved for consented live inspection." },
          { label: "02 · Run named checks", detail: "Once connected, a deterministic catalog must examine only what was acquired. It must not crawl, submit forms, or guess paths." },
          { label: "03 · Read unknowns first", detail: "Any real result must keep configuration, data access, repository history, and authenticated behavior visible as limits." },
          { label: "04 · Keep the record honest", detail: "Any durable record must carry method version, observation time, evidence recipe, and freshness." },
        ]} />
      </section>
      <section className="shell closing-callout"><p className="eyebrow">Start with the boundary</p><h2>Review what the launch check will—and will not—inspect.</h2><ButtonLink href="/check" variant="paper">Review the contract</ButtonLink></section>
    </main>
  );
}
