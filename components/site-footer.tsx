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
          <Link href="/security">Security & privacy</Link>
          <Link href="/verify">Verify a record</Link>
          <a href="https://github.com/anchitjaincfa/code-doctor/issues/new">Contact on GitHub</a>
        </nav>
        <p className="fine-print">Evidence has edges. Every Code Doctor result names them.</p>
      </div>
    </footer>
  );
}
