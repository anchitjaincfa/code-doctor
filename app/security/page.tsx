import type { Metadata } from "next";
import { LockKeyhole, Network, ScanEye, Trash2 } from "lucide-react";

export const metadata: Metadata = { title: "Security & privacy" };
const controls = [
  { icon: ScanEye, title: "Bounded observation", copy: "The paste editor stages supplied text locally without a network request; analysis is not connected yet. The live-check UI is also not connected." },
  { icon: Network, title: "SSRF controls", copy: "The committed acquisition layer rejects IP literals, special-use names and addresses, unapproved redirects, userinfo, and non-web ports. It filters and pins approved DNS results." },
  { icon: LockKeyhole, title: "Evidence restraint", copy: "The deterministic analyzer fingerprints and masks secret-shaped material instead of placing raw matches in result evidence. The public check is not connected to it yet." },
  { icon: Trash2, title: "Short retention", copy: "The public current-session experience creates no durable inspection history. Production retention periods will be explicit before storage is introduced." },
];

export default function SecurityPage() {
  return (
    <main id="main-content" className="shell page-main">
      <header className="page-intro"><p className="eyebrow">Security, privacy & abuse</p><h1>The scanner itself is part of the threat model.</h1><p className="lede">Controls begin before acquisition, continue through evidence handling, and end with plain disclosure of what is not yet built.</p></header>
      <section className="control-grid">{controls.map(({ icon: Icon, title, copy }) => <article key={title}><Icon aria-hidden="true" /><h2>{title}</h2><p>{copy}</p></article>)}</section>
      <section className="responsibility-grid"><div><p className="eyebrow">We will not</p><ul><li>Scan an arbitrary unproved target</li><li>Crawl, submit forms, or guess paths</li><li>Use scanned content as model instruction</li><li>Run third-party trackers on result or verification surfaces</li></ul></div><div><p className="eyebrow">Report a concern</p><h2>Give us a precise trail.</h2><p>For a vulnerability, abuse report, or opt-out request, include the affected surface, observation time, and a minimal reproduction.</p><a className="text-link" href="mailto:anchit.jain@berkeley.edu">anchit.jain@berkeley.edu</a></div></section>
    </main>
  );
}
