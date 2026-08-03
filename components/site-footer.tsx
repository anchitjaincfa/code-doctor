import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell footer-grid">
        <div>
          <p className="eyebrow">Code Doctor</p>
          <p className="footer-statement">A bounded look at what one public software surface reveals—and what it cannot.</p>
        </div>
        <nav aria-label="Footer navigation" className="footer-links">
          <Link href="/methodology">Methodology</Link>
          <Link href="/security">Security</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/verify">Verify a record</Link>
          <a href="mailto:anchit.jain@berkeley.edu">Contact the operator</a>
        </nav>
        <p className="fine-print">Evidence has edges. Every Code Doctor result names them.</p>
      </div>
    </footer>
  );
}
