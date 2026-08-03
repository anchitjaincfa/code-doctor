import type { Metadata } from "next";
import { Fingerprint, KeyRound, Timer, UserCheck } from "lucide-react";

export const metadata: Metadata = { title: "Verify a record" };

export default function VerifyPage() {
  return (
    <main id="main-content" className="shell page-main">
      <header className="page-intro"><p className="eyebrow">Independent record verifier · contract preview</p><h1>Check the record, then read what it cannot prove.</h1><p className="lede">The verifier will evaluate four separate questions. A valid signature will never be presented as a statement about the application as a whole.</p></header>
      <form className="verify-form"><label htmlFor="manifest">Signed Code Doctor record</label><p className="field-help">Paste a JSON manifest. Verification will run locally in this surface when the signed-artifact service ships.</p><textarea id="manifest" rows={10} placeholder={'{ "schema": "code-doctor-record/1", "subject": "…" }'} /><button className="button button-disabled" type="button" aria-disabled="true">Verifier planned</button></form>
      <section className="verdict-contract" aria-labelledby="verdict-heading"><div className="section-heading"><p className="eyebrow">Verdict contract</p><h2 id="verdict-heading">Four answers, kept separate.</h2></div><div className="control-grid compact-controls"><article><Fingerprint aria-hidden="true" /><h3>Structure & digest</h3><p>Did the record retain its canonical bytes and declared SHA-256 digest?</p></article><article><KeyRound aria-hidden="true" /><h3>Signature & key</h3><p>Does the signature match a key valid for the recorded issuance window?</p></article><article><Timer aria-hidden="true" /><h3>Freshness</h3><p>Is the observation still within its signed expiry window?</p></article><article><UserCheck aria-hidden="true" /><h3>Authorization</h3><p>What evidence linked the subject to the party who requested acquisition?</p></article></div></section>
      <p className="certification-note">Signature verification does not prove completeness, currentness beyond the signed clock, ownership beyond the recorded authorization, or absence of risk. It is not a security certification.</p>
    </main>
  );
}
