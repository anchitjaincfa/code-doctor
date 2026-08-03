import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, CircleAlert, CircleDashed, Eye, FlaskConical } from "lucide-react";

export function ButtonLink({ href, children, variant = "ink" }: { href: string; children: ReactNode; variant?: "ink" | "paper" | "quiet" }) {
  return <Link className={`button button-${variant}`} href={href}>{children}<ArrowRight size={16} aria-hidden="true" /></Link>;
}

export function StateMark({ state }: { state: "unknown" | "inconclusive" | "exposed" | "observed" | "expected-public" }) {
  const config = {
    unknown: { label: "Unknown with this check", icon: CircleDashed },
    inconclusive: { label: "Inconclusive", icon: CircleAlert },
    exposed: { label: "Exposed — confirmed", icon: CircleAlert },
    observed: { label: "Observed", icon: Eye },
    "expected-public": { label: "Expected public", icon: Eye },
  }[state];
  const Icon = config.icon;
  return <span className={`state-mark state-${state}`}><Icon size={15} aria-hidden="true" />{config.label}</span>;
}

export function EvidenceTimeline({ items }: { items: Array<{ label: string; detail: string }> }) {
  return <ol className="evidence-timeline" aria-label="Evidence timeline">{items.map((item) => <li key={item.label}><span>{item.label}</span><p>{item.detail}</p></li>)}</ol>;
}

export function ResultPanel({ state, title, consequence, evidence, limit, className = "" }: {
  state: "unknown" | "inconclusive" | "exposed" | "observed" | "expected-public";
  title: string; consequence: string; evidence: string; limit: string; className?: string;
}) {
  return (
    <article className={`result-panel ${className}`}>
      <StateMark state={state} />
      <h3>{title}</h3>
      <dl className="result-details">
        <div><dt>Why it matters</dt><dd>{consequence}</dd></div>
        <div><dt>Evidence</dt><dd><code>{evidence}</code></dd></div>
        <div><dt>Scope & limit</dt><dd>{limit}</dd></div>
      </dl>
    </article>
  );
}

export function CoveragePanel({ checked, unknown }: { checked: number; unknown: number }) {
  return (
    <section className="coverage-panel" aria-label="Coverage summary">
      <div><p className="eyebrow">Coverage, not a score</p><h2>What this observation could—and could not—see.</h2></div>
      <dl>
        <div><dt>{unknown}</dt><dd>high-consequence areas remain unknown</dd></div>
        <div><dt>{checked}</dt><dd>named response checks completed</dd></div>
      </dl>
    </section>
  );
}

export function TourWatermark() {
  return <p className="tour-watermark"><FlaskConical size={14} aria-hidden="true" />Illustrative tour · not a live result</p>;
}

export function PlannedCard({ title, children, illustrative = false }: { title: string; children: ReactNode; illustrative?: boolean }) {
  return (
    <article className={`planned-card ${illustrative ? "tour-card" : ""}`}>
      {illustrative ? <TourWatermark /> : null}
      <span className="planned-label">Planned</span>
      <h3>{title}</h3>
      <p>{children}</p>
      <div className="planned-empty" aria-label={`${title} has no tour data`}>No illustrative records</div>
    </article>
  );
}
