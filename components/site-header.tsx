import Link from "next/link";
import { Stethoscope } from "lucide-react";

const navigation = [
  { href: "/check", label: "Check" },
  { href: "/methodology", label: "Methodology" },
  { href: "/pricing", label: "Pricing" },
  { href: "/security", label: "Security" },
  { href: "/verify", label: "Verify" },
];

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Link className="wordmark" href="/" aria-label="Code Doctor home">
          <span className="wordmark-mark" aria-hidden="true"><Stethoscope size={18} /></span>
          <span>Code Doctor</span>
        </Link>
        <nav className="primary-nav" aria-label="Primary navigation">
          {navigation.map((item) => <Link key={item.href} href={item.href}>{item.label}</Link>)}
        </nav>
        <Link className="button button-compact button-ink header-action" href="/check">Begin a check</Link>
      </div>
    </header>
  );
}
