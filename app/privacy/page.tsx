import type { Metadata } from "next";
import { Database, EyeOff, KeyRound, ShieldCheck } from "lucide-react";

export const metadata: Metadata = { title: "Privacy" };

const practices = [
  {
    icon: Database,
    title: "Current-session processing",
    copy: "The launch experience does not create an account or a durable inspection history. Pasted response text and verification records are handled for the current request or browser session only.",
  },
  {
    icon: EyeOff,
    title: "No product telemetry",
    copy: "The repository includes no application analytics or telemetry SDK. Result and verification surfaces do not run third-party trackers.",
  },
  {
    icon: KeyRound,
    title: "No secrets required",
    copy: "Do not submit passwords, private keys, session cookies, customer records, or other confidential material. The public experience does not need them.",
  },
  {
    icon: ShieldCheck,
    title: "Authorization first",
    copy: "Live acquisition is limited to the exact committed demonstration target. Arbitrary targets are refused; durable domain-proof issuance is still planned.",
  },
];

export default function PrivacyPage() {
  return (
    <main id="main-content" className="shell page-main">
      <header className="page-intro">
        <p className="eyebrow">Privacy · updated August 3, 2026</p>
        <h1>Small scope, short-lived data.</h1>
        <p className="lede">
          Code Doctor is designed for bounded, current-session inspection. This notice describes the public
          preview as shipped today, including the limits that still matter.
        </p>
      </header>

      <section className="control-grid compact-controls" aria-label="Privacy practices">
        {practices.map(({ icon: Icon, title, copy }) => (
          <article key={title}>
            <Icon aria-hidden="true" />
            <h2>{title}</h2>
            <p>{copy}</p>
          </article>
        ))}
      </section>

      <section className="responsibility-grid">
        <div>
          <p className="eyebrow">What is processed</p>
          <h2>Only what the selected operation needs.</h2>
          <p>
            Paste mode accepts a URL plus supplied status, headers, and body. Live mode accepts a URL for the
            committed range only. Verification accepts a signed artifact. Hosting and network providers may
            retain ordinary operational logs under their own controls; Code Doctor does not present that as
            zero-log operation.
          </p>
        </div>
        <div>
          <p className="eyebrow">What is not promised</p>
          <h2>No archive and no certification.</h2>
          <p>
            There is no user account, durable result history, marketing profile, or sale of submitted content in
            the public preview. A result is a bounded observation—not a security, privacy, legal, or compliance
            certification.
          </p>
        </div>
      </section>

      <section className="limitation-box">
        <p className="eyebrow">Questions or deletion concerns</p>
        <p>
          Contact <a className="text-link" href="mailto:anchit.jain@berkeley.edu">anchit.jain@berkeley.edu</a> with
          the affected surface and approximate time. Because the product creates no durable inspection history,
          there may be no product record to retrieve or delete.
        </p>
      </section>
    </main>
  );
}
