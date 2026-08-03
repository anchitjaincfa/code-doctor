"use client";

import { useState } from "react";
import { ClipboardPaste, Globe2 } from "lucide-react";
import { CoveragePanel, EvidenceTimeline, ResultPanel } from "@/components/ui";

const sampleResponse = `HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8
Server: Next.js
Set-Cookie: session=[redacted]; Path=/; HttpOnly

<!doctype html><html><head><title>Example</title></head><body>…</body></html>`;

export default function CheckPage() {
  const [mode, setMode] = useState<"paste" | "range">("paste");
  const [response, setResponse] = useState("");
  const [showResult, setShowResult] = useState(false);
  function inspect() { if (!response.trim()) setResponse(sampleResponse); setShowResult(true); }

  return (
    <main id="main-content" className="shell page-main">
      <header className="page-intro check-intro">
        <p className="eyebrow">Public response check</p><h1>Set the boundary before the finding.</h1>
        <p className="lede">Supply one response as text, or use a target that has already authorized live inspection. The two paths never blur.</p>
      </header>
      <section className="check-workbench" aria-label="Choose an inspection mode">
        <div className="mode-tabs" role="tablist" aria-label="Inspection mode">
          <button role="tab" aria-selected={mode === "paste"} onClick={() => { setMode("paste"); setShowResult(false); }}><ClipboardPaste size={18} aria-hidden="true" />Paste a response</button>
          <button role="tab" aria-selected={mode === "range"} onClick={() => { setMode("range"); setShowResult(false); }}><Globe2 size={18} aria-hidden="true" />Authorized range</button>
        </div>
        {mode === "paste" ? (
          <div className="mode-panel" role="tabpanel">
            <label htmlFor="response-input">Response headers and optional HTML</label>
            <p className="field-help">Analysis happens on the text you provide. This mode makes no network request.</p>
            <textarea id="response-input" value={response} onChange={(event) => setResponse(event.target.value)} placeholder={sampleResponse} rows={12} spellCheck={false} />
            <div className="form-footer"><p>Do not paste passwords, private keys, or customer records.</p><button className="button button-ink" type="button" onClick={inspect}>Inspect supplied text</button></div>
          </div>
        ) : (
          <div className="mode-panel" role="tabpanel">
            <label htmlFor="range-target">Authorized target</label>
            <p className="field-help">Live requests are limited to targets that explicitly permit this inspection. Other targets are refused before a request is made.</p>
            <select id="range-target" defaultValue="range.code-doctor.invalid"><option value="range.code-doctor.invalid">Code Doctor consented range · range.code-doctor.invalid</option></select>
            <div className="authorization-note"><strong>Authorization boundary</strong><span>This illustrative target is reserved and will be wired to the consented range service.</span></div>
            <div className="form-footer"><p>Ports 80/443 only · bounded redirects, bytes, and time.</p><button className="button button-ink" type="button" onClick={() => setShowResult(true)}>Preview range contract</button></div>
          </div>
        )}
      </section>
      {showResult ? <ResultExperience mode={mode} /> : null}
    </main>
  );
}

function ResultExperience({ mode }: { mode: "paste" | "range" }) {
  return (
    <section className="result-experience" aria-live="polite">
      <header className="scope-headline">
        <p className="eyebrow">Current-session result · illustrative fixture</p>
        <h2>We looked at one thing: {mode === "paste" ? "the response text you supplied" : "the selected authorized response"}.</h2>
        <p>Most ways an application leaks customer data are invisible from outside, and this observation did not look at them.</p>
      </header>
      <section className="result-group unknowns-first" aria-labelledby="unknown-title">
        <div className="group-heading"><span>01</span><div><p className="eyebrow">Lead with limits</p><h2 id="unknown-title">High-consequence unknowns</h2></div></div>
        <div className="result-grid">
          <ResultPanel state="unknown" title="Database access rules were not observable" consequence="A public response cannot show whether customer rows are isolated by policy." evidence="not_available: requires credentialed configuration" limit="No database or control-plane connection was authorized." />
          <ResultPanel state="unknown" title="Repository history was not examined" consequence="Removed credentials or sensitive files may remain in commit history." evidence="not_available: requires repository authorization" limit="The check received a response, not source control access." />
          <ResultPanel state="inconclusive" title="Authenticated behavior remains undecided" consequence="Private routes may behave differently after sign-in." evidence="not_attempted: passive response only" limit="No account, session, form, or private path was used." />
        </div>
      </section>
      <section className="result-group observations-after" aria-labelledby="observed-title">
        <div className="group-heading"><span>02</span><div><p className="eyebrow">Then observations</p><h2 id="observed-title">What the supplied response showed</h2></div></div>
        <div className="result-grid">
          <ResultPanel state="exposed" title="A framework identifier was disclosed" consequence="Specific framework details can narrow an attacker's search." evidence="server: Next.js" limit="Observed only in the supplied response header." />
          <ResultPanel state="observed" title="The session cookie used HttpOnly" consequence="HttpOnly limits one browser script access path; other cookie controls still matter." evidence="set-cookie: session=[redacted]; HttpOnly" limit="Secure and SameSite were not present in this supplied line." />
          <ResultPanel state="expected-public" title="HTML document metadata was public" consequence="Page titles and framework markup are normally public, but embedded data needs separate review." evidence="<title>Example</title>" limit="Only the supplied excerpt was examined." />
        </div>
      </section>
      <CoveragePanel checked={12} unknown={8} />
      <EvidenceTimeline items={[
        { label: "Input bounded", detail: mode === "paste" ? "User-supplied text; no network acquisition." : "Authorized-range contract preview; no arbitrary target." },
        { label: "Catalog pinned", detail: "Public-response catalog v0.1.0 · illustrative fixture." },
        { label: "Evidence redacted", detail: "Cookie values and secret-shaped material are not reproduced." },
        { label: "Freshness explicit", detail: "Current-session fixture; no signed or durable record was created." },
      ]} />
      <p className="certification-note">This bounded observation is not a security certification, penetration test, or statement about the application as a whole.</p>
    </section>
  );
}
