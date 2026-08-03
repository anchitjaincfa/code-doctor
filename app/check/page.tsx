"use client";

import { useState } from "react";
import { ClipboardPaste, Globe2 } from "lucide-react";
import { PlannedCard } from "@/components/ui";

type CheckMode = "paste" | "range";

const ALLOWLISTED_RANGE_URL = "https://code-doctor-range.vercel.app";

export default function CheckPage() {
  const [mode, setMode] = useState<CheckMode>("paste");
  const [response, setResponse] = useState("");

  return (
    <main id="main-content" className="shell page-main">
      <header className="page-intro check-intro">
        <p className="eyebrow">Public response check · contract preview</p>
        <h1>Set the boundary before the finding.</h1>
        <p className="lede">
          Supply one response as text, or review the boundary for the one target that has authorized live
          inspection. This page does not produce findings until acquisition and deterministic catalog analysis
          are connected end to end.
        </p>
      </header>

      <section className="check-workbench" aria-label="Choose an inspection mode">
        <div className="mode-tabs" role="tablist" aria-label="Inspection mode">
          <button
            id="check-tab-paste"
            type="button"
            role="tab"
            aria-selected={mode === "paste"}
            aria-controls="check-panel-paste"
            tabIndex={mode === "paste" ? 0 : -1}
            onClick={() => setMode("paste")}
          >
            <ClipboardPaste size={18} aria-hidden="true" />
            Paste a response
          </button>
          <button
            id="check-tab-range"
            type="button"
            role="tab"
            aria-selected={mode === "range"}
            aria-controls="check-panel-range"
            tabIndex={mode === "range" ? 0 : -1}
            onClick={() => setMode("range")}
          >
            <Globe2 size={18} aria-hidden="true" />
            Authorized range
          </button>
        </div>

        {mode === "paste" ? (
          <section
            id="check-panel-paste"
            className="mode-panel"
            role="tabpanel"
            aria-labelledby="check-tab-paste"
          >
            <label htmlFor="response-input">Response headers and optional HTML</label>
            <p className="field-help">
              The editor stages only the text you provide in this browser. It makes no network request.
            </p>
            <textarea
              id="response-input"
              value={response}
              onChange={(event) => setResponse(event.target.value)}
              placeholder={"HTTP/1.1 200 OK\nContent-Type: text/html; charset=utf-8\n\n<!doctype html>…"}
              rows={12}
              spellCheck={false}
            />
            <div className="contract-banner" role="status">
              <strong>No analysis has run.</strong>
              <span>
                Catalog wiring is still in progress. Pasting text here cannot create a claim, finding, coverage
                count, or signed record.
              </span>
            </div>
          </section>
        ) : (
          <section
            id="check-panel-range"
            className="mode-panel"
            role="tabpanel"
            aria-labelledby="check-tab-range"
          >
            <h2 className="form-heading">Consented range boundary</h2>
            <p className="field-help">
              Live acquisition will remain limited to one exact committed target. Arbitrary URLs are outside
              this product boundary.
            </p>
            <div className="authorization-note">
              <strong>Only permitted target</strong>
              <span><code>{ALLOWLISTED_RANGE_URL}</code></span>
            </div>
            <div className="range-contract">
              <article>
                <span>01</span>
                <h3>Refusal before egress</h3>
                <p>Any other target must return <code>TARGET_NOT_AUTHORIZED</code> before a request.</p>
              </article>
              <article>
                <span>02</span>
                <h3>Strict request budget</h3>
                <p>Ports 80/443 only, with bounded redirects, decoded bytes, request count, and time.</p>
              </article>
              <article>
                <span>03</span>
                <h3>Network revalidation</h3>
                <p>Special-use targets are rejected, approved DNS is pinned, and every redirect is checked again.</p>
              </article>
            </div>
            <div className="contract-banner" role="status">
              <strong>No network request was made.</strong>
              <span>This contract preview cannot create a range observation or result.</span>
            </div>
            <PlannedCard title="Live authorized-range result">
              Acquisition and catalog analysis must be connected before this surface can present an observation.
            </PlannedCard>
          </section>
        )}
      </section>

      <section className="limitation-box check-limits">
        <p className="eyebrow">What is intentionally absent</p>
        <p>
          No score, no populated finding, and no implication that a response was examined when it was not.
          Illustrative output remains isolated under <code>/tour</code>.
        </p>
      </section>
    </main>
  );
}
