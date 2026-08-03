"use client";

import { useState, type FormEvent } from "react";

type VerdictStatus = "PASS" | "FAIL" | "INCONCLUSIVE";

interface VerificationVerdict {
  readonly status: VerdictStatus;
  readonly reason: string;
}

interface ArtifactVerification {
  readonly integrity: VerificationVerdict;
  readonly signatureAndKey: VerificationVerdict;
  readonly freshness: VerificationVerdict;
  readonly subjectAuthorization: VerificationVerdict;
  readonly caveat: string;
}

interface VerifyApiResponse {
  readonly ok?: boolean;
  readonly verification?: ArtifactVerification;
  readonly error?: { readonly message?: string };
}

function VerdictCard({ title, verdict }: { title: string; verdict: VerificationVerdict }) {
  return (
    <article className={`verification-verdict verdict-${verdict.status.toLowerCase()}`}>
      <div className="verdict-line">
        <h3>{title}</h3>
        <span className="verdict-status">{verdict.status}</span>
      </div>
      <p>{verdict.reason}</p>
    </article>
  );
}

export default function VerifierClient() {
  const [manifest, setManifest] = useState("");
  const [verification, setVerification] = useState<ArtifactVerification | null>(null);
  const [error, setError] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isVerifying) return;

    setVerification(null);
    setError("");

    let artifact: unknown;
    try {
      artifact = JSON.parse(manifest) as unknown;
    } catch {
      setError("The record must be valid JSON before it can be verified.");
      return;
    }

    if (!artifact || typeof artifact !== "object" || Array.isArray(artifact)) {
      setError("The record must be a JSON object.");
      return;
    }

    setIsVerifying(true);
    try {
      const response = await fetch("/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ artifact }),
      });
      const payload = await response.json() as VerifyApiResponse;
      if (!response.ok || payload.ok !== true || !payload.verification) {
        setError(payload.error?.message ?? "The verification service refused this record.");
        return;
      }
      setVerification(payload.verification);
    } catch {
      setError("The verification service could not be reached. No verdict was produced.");
    } finally {
      setIsVerifying(false);
    }
  }

  const liveMessage = isVerifying
    ? "Verifying the record…"
    : verification
      ? "Verification complete. Review the four independent verdicts below."
      : error
        ? "Verification did not complete. Review the error below."
        : "No verification has run. Paste a signed record to receive four separate verdicts.";

  return (
    <>
      <form className="verify-form" onSubmit={submit} noValidate aria-busy={isVerifying}>
        <label htmlFor="manifest">Signed Code Doctor record</label>
        <p className="field-help">
          Paste the complete signed artifact JSON. It is sent to this service&apos;s deterministic verification
          endpoint; it is never interpreted as proof that an application is safe.
        </p>
        <textarea
          id="manifest"
          value={manifest}
          onChange={(event) => setManifest(event.target.value)}
          rows={10}
          placeholder={'{ "manifest": { … }, "integrity": { … }, "signature": { … } }'}
          spellCheck={false}
        />
        <p className="data-handling-note">Do not paste a record containing passwords, private keys, or customer data.</p>
        <div className="form-footer verifier-submit-row">
          <p>Four independent verdicts are returned. No overall safety verdict is calculated.</p>
          <button
            className="button button-ink"
            type="submit"
            aria-disabled={isVerifying}
            aria-controls="verification-output"
          >
            {isVerifying ? "Verifying…" : "Verify record"}
          </button>
        </div>
        <p className="verifier-status" aria-live="polite" aria-atomic="true">{liveMessage}</p>
        {error ? <p className="form-status form-error" role="alert">{error}</p> : null}
      </form>

      <div id="verification-output">
        {verification ? (
          <section className="verifier-results" aria-labelledby="verification-result-heading">
            <div className="section-heading">
              <p className="eyebrow">Deterministic verifier response</p>
              <h2 id="verification-result-heading">Verification result</h2>
            </div>
            <div className="verification-grid">
              <VerdictCard title="Structure & digest" verdict={verification.integrity} />
              <VerdictCard title="Signature & key" verdict={verification.signatureAndKey} />
              <VerdictCard title="Freshness" verdict={verification.freshness} />
              <VerdictCard title="Subject authorization" verdict={verification.subjectAuthorization} />
            </div>
            <p className="certification-note">{verification.caveat}</p>
          </section>
        ) : null}
      </div>
    </>
  );
}
