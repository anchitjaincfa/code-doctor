import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Ban, Scale, Wrench } from "lucide-react";

export const metadata: Metadata = { title: "Terms" };

const terms = [
  {
    icon: BadgeCheck,
    title: "Use authorized material",
    copy: "Submit only content you own or are authorized to assess. Live acquisition remains restricted to the committed demonstration target.",
  },
  {
    icon: Ban,
    title: "Do not abuse the service",
    copy: "Do not use Code Doctor to probe third parties, disrupt systems, evade access controls, submit malware, or expose another person's confidential data.",
  },
  {
    icon: Scale,
    title: "A result is not assurance",
    copy: "Findings describe bounded evidence. They are not a penetration test, guarantee, legal opinion, compliance assessment, or security certification.",
  },
  {
    icon: Wrench,
    title: "Preview availability",
    copy: "The preview may change, pause, or produce incomplete output. Preserve any record you need because the service does not provide durable history.",
  },
];

export default function TermsPage() {
  return (
    <main id="main-content" className="shell page-main">
      <header className="page-intro">
        <p className="eyebrow">Preview terms · effective August 3, 2026</p>
        <h1>Use the tool only where you have authority.</h1>
        <p className="lede">
          These plain-language terms govern the Code Doctor public preview. By using it, you accept the limits
          below and remain responsible for the material and targets you submit.
        </p>
      </header>

      <section className="control-grid compact-controls" aria-label="Preview terms">
        {terms.map(({ icon: Icon, title, copy }) => (
          <article key={title}>
            <Icon aria-hidden="true" />
            <h2>{title}</h2>
            <p>{copy}</p>
          </article>
        ))}
      </section>

      <section className="responsibility-grid">
        <div>
          <p className="eyebrow">Your responsibility</p>
          <h2>Read scope and unknowns before acting.</h2>
          <p>
            You are responsible for deciding whether a check is lawful and appropriate, protecting sensitive
            inputs, and independently validating decisions with material consequences. Do not present an
            illustrative tour or bounded result as a claim about an application as a whole.
          </p>
        </div>
        <div>
          <p className="eyebrow">Service limits</p>
          <h2>Provided as an evaluation preview.</h2>
          <p>
            To the extent permitted by law, the preview is provided without warranties of uninterrupted
            availability, completeness, fitness for a purpose, or absence of risk. Nothing here overrides rights
            that cannot lawfully be limited.
          </p>
        </div>
      </section>

      <section className="limitation-box">
        <p className="eyebrow">Privacy and contact</p>
        <p>
          Read the <Link className="text-link" href="/privacy">privacy notice</Link>. Questions, abuse reports,
          or opt-out requests can be sent to <a className="text-link" href="mailto:anchit.jain@berkeley.edu">anchit.jain@berkeley.edu</a>.
        </p>
      </section>
    </main>
  );
}
