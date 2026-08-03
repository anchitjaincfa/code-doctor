import type { Metadata } from "next";
import { LockKeyhole, Network, ScanEye, Trash2 } from "lucide-react";

export const metadata: Metadata = { title: "Security & privacy" };
const controls = [
  { icon: ScanEye, title: "Bounded observation", copy: "Paste mode analyzes supplied text without a network request. Live mode is limited to authorized targets and strict request budgets." },
  { icon: Network, title: "SSRF controls", copy: "IP literals, special-use names and addresses, unapproved redirects, userinfo, and non-web ports are rejected. Approved DNS results are filtered and pinned." },
  { icon: LockKeyhole, title: "Evidence restraint", copy: "Secret-shaped material is fingerprinted and masked. Raw matches are not placed in result evidence." },
  { icon: Trash2, title: "Short retention", copy: "The public current-session experience creates no durable inspection history. Production retention periods will be explicit before storage is introduced." },
];

export default function SecurityPage() {
  return (
    <main id="main-content" className="shell page-main">
      <header className="page-intro"><p className="eyebrow">Security, privacy & abuse</p><h1>The scanner itself is part of the threat model.</h1><p className="lede">Controls begin before acquisition, continue through evidence handling, and end with plain disclosure of what is not yet built.</p></header>
      <section className="control-grid">{controls.map(({ icon: Icon, title, copy }) => <article key={title}><Icon aria-hidden="true" /><h2>{title}</h2><p>{copy}</p></article>)}</section>
      <section className="responsibility-grid"><div><p className="eyebrow">We will not</p><ul><li>Scan an arbitrary unproved target</li><li>Crawl, submit forms, or guess paths</li><li>Use scanned content as model instruction</li><li>Run third-party trackers on result or verification surfaces</li></ul></div><div><p className="eyebrow">Report a concern</p><h2>Give us a precise trail.</h2><p>For a vulnerability, abuse report, or opt-out request, include the affected surface, observation time, and a minimal reproduction.</p><a className="text-link" href="https://github.com/anchitjaincfa/code-doctor/security/advisories/new">Open a private GitHub security report</a></div></section>
    </main>
  );
}
