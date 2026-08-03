import type { Metadata } from "next";
import { StateMark } from "@/components/ui";
import { CATALOG_VERSION } from "@/lib/catalog";

export const metadata: Metadata = { title: "Methodology" };
const catalog = [
  ["Transport", "TLS/HTTPS observation, HTTP upgrade, and HSTS"],
  ["Browser policy", "CSP, framing controls, content type, referrer, and permissions policy"],
  ["Session surface", "Cookie Secure, HttpOnly, and SameSite attributes"],
  ["Cross-origin", "Dangerous CORS combinations"],
  ["Disclosure", "Framework headers, inline hydration data, secret-shaped values, and source-map references"],
];

export default function MethodologyPage() {
  return (
    <main id="main-content" className="shell page-main">
      <header className="page-intro"><p className="eyebrow">Methodology · public-response catalog v{CATALOG_VERSION}</p><h1>A claim is only as useful as its boundary.</h1><p className="lede">The catalog method is passive, deterministic, and pinned to named checks. The public check is not connected to it yet; when connected, it will describe an observation—not the whole application.</p></header>
      <section className="method-grid">
        <article className="method-principle"><span>01</span><h2>Authorization precedes acquisition.</h2><p>Paste mode makes no request. Launch live mode is limited to the exact committed allowlist, with refusal before egress. Demonstrated domain-control acquisition remains planned until a public route implements it.</p></article>
        <article className="method-principle"><span>02</span><h2>Failure cannot look clean.</h2><p>Timed-out, rate-limited, incomplete, or refused work produces an explicit inconclusive or refusal state—not an absence claim.</p></article>
        <article className="method-principle"><span>03</span><h2>Unknowns stay in view.</h2><p>The denominator starts with the pinned catalog. A check disappears only when evidence shows it is not applicable.</p></article>
      </section>
      <section className="catalog-section"><div className="section-heading"><p className="eyebrow">Launch catalog</p><h2>What a supplied public response can reveal.</h2><p>Each family contains positive, negative, and inconclusive cases. Secret-shaped values are fingerprinted and masked.</p></div><div className="catalog-list">{catalog.map(([name, checks], index) => <article key={name}><span>{String(index + 1).padStart(2, "0")}</span><h3>{name}</h3><p>{checks}</p></article>)}</div></section>
      <section className="state-lexicon"><div><p className="eyebrow">Claim language</p><h2>States say what happened to the check.</h2></div><div className="lexicon-list">
        <p><StateMark state="exposed" /> Directly observed and reproducible.</p><p><StateMark state="expected-public" /> Intentionally public material with an unobserved control.</p><p><StateMark state="observed" /> A named check completed and recorded an observation.</p><p><StateMark state="inconclusive" /> Work began but could not decide.</p><p><StateMark state="unknown" /> The present capability or authorization cannot answer.</p>
      </div></section>
      <section className="limitation-box"><p className="eyebrow">Explicit non-goals at launch</p><p>Not a certification, penetration test, vulnerability scanner, repository-history scanner, authenticated behavior scanner, or remediation service. It does not crawl, submit forms, guess paths, or claim the absence of risk.</p></section>
    </main>
  );
}
