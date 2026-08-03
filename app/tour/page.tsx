import type { Metadata } from "next";
import { CoveragePanel, PlannedCard, ResultPanel, TourWatermark } from "@/components/ui";

export const metadata: Metadata = { title: "[Tour] Illustrative result" };

export default function TourPage() {
  return (
    <main id="main-content" className="tour-surface"><div className="shell page-main">
      <header className="page-intro tour-intro"><p className="eyebrow">Illustrative tour · example.invalid</p><h1>A result that shows its edges.</h1><p className="lede">This reserved <code>.invalid</code> identity cannot be a real customer. Every populated card below illustrates behavior the connected public-response experience is designed to produce. Analysis is not connected yet.</p></header>
      <section className="scope-headline tour-card"><TourWatermark /><p className="eyebrow">Illustrative current-session result</p><h2>We looked at one thing: supplied response text for example.invalid.</h2><p>Most ways an application leaks customer data are invisible from outside, and this observation did not look at them.</p></section>
      <section className="result-group unknowns-first" aria-labelledby="tour-unknowns"><div className="group-heading"><span>01</span><div><p className="eyebrow">Unknowns lead</p><h2 id="tour-unknowns">High-consequence unknowns</h2></div></div><div className="result-grid">
        <div className="tour-card"><TourWatermark /><ResultPanel state="unknown" title="Database policy was not observable" consequence="Public markup cannot show whether customer rows are isolated." evidence="not_available: credentialed control plane" limit="No application connection was supplied." /></div>
        <div className="tour-card"><TourWatermark /><ResultPanel state="inconclusive" title="Authenticated routes were not exercised" consequence="Private behavior may differ after sign-in." evidence="not_attempted: passive response" limit="No account or session was used." /></div>
      </div></section>
      <section className="result-group observations-after" aria-labelledby="tour-observed"><div className="group-heading"><span>02</span><div><p className="eyebrow">Observed in fixture</p><h2 id="tour-observed">What the supplied response showed</h2></div></div><div className="result-grid">
        <div className="tour-card"><TourWatermark /><ResultPanel state="exposed" title="Framework identifier disclosed" consequence="Version clues can narrow an attacker's search." evidence="server: Example Framework" limit="Illustrative header fixture only." /></div>
        <div className="tour-card"><TourWatermark /><ResultPanel state="observed" title="Cookie attribute recorded" consequence="One browser control was visible; other controls still matter." evidence="set-cookie: session=[redacted]; HttpOnly" limit="Illustrative response line only." /></div>
      </div></section>
      <div className="tour-card tour-coverage"><TourWatermark /><CoveragePanel checked={12} unknown={8} /></div>
      <section className="planned-section"><div className="section-heading"><p className="eyebrow">Roadmap is visibly empty</p><h2>Planned capabilities do not borrow illustrative data.</h2></div><div className="result-grid"><PlannedCard title="Configuration connectors" illustrative>Read-only provider configuration and evidence-bearing applicability.</PlannedCard><PlannedCard title="Continuous monitoring" illustrative>Scheduled checks, deployment regression, and notification controls.</PlannedCard><PlannedCard title="Remediation workflows" illustrative>Independent provider choice without altering the diagnostic record.</PlannedCard></div></section>
    </div></main>
  );
}
