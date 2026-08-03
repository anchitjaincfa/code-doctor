"use client";

import { useRef, useState, type FormEvent } from "react";
import { ClipboardPaste, Globe2 } from "lucide-react";
import {
  DEFAULT_PASTED_SOURCE_URL,
  HttpResponseParseError,
  MAX_RAW_RESPONSE_BYTES,
  parseRawHttpResponse,
} from "@/lib/client/parse-http-response";

const RANGE_URL = "https://code-doctor-range.vercel.app/";

type CheckMode = "paste" | "range";
type ClaimState =
  | "EXPOSED_CONFIRMED"
  | "EXPOSED_INDICATED"
  | "EXPECTED_PUBLIC"
  | "NOT_OBSERVED"
  | "INCONCLUSIVE"
  | "UNVERIFIABLE_WITHOUT"
  | "NOT_APPLICABLE"
  | "SUPPRESSED";
type Consequence = "CRITICAL" | "HIGH" | "MODERATE" | "LOW";

interface RenderableEvidence {
  readonly summary: string;
  readonly fingerprint?: string;
  readonly recipe: {
    readonly source: string;
    readonly selector: string;
    readonly transformation: string;
  };
  readonly redaction: "NONE" | "MASKED" | "METADATA_ONLY";
  readonly observedAt: string;
  readonly expiresAt: string;
  readonly catalogVersion: string;
  readonly freshness: string;
}

interface RenderableClaim {
  readonly checkId: string;
  readonly state: ClaimState;
  readonly check: {
    readonly title: string;
    readonly businessConsequence: string;
    readonly consequence: Consequence;
  };
  readonly evidence: readonly RenderableEvidence[];
  readonly limitation?: string;
  readonly applicabilityEvidence?: {
    readonly reason: string;
    readonly evidence: RenderableEvidence;
  };
}

interface ObservationResponse {
  readonly ok: true;
  readonly run: {
    readonly subject: string;
    readonly state: "COMPLETED" | "INCONCLUSIVE";
    readonly stateChangedAt: string;
    readonly provenance: {
      readonly kind: "REAL";
      readonly acquisition: "USER_SUPPLIED" | "AUTHORIZED_RANGE";
    };
  };
  readonly catalog: {
    readonly version: string;
    readonly size: number;
  };
  readonly result: {
    readonly headline: string;
    readonly complete: boolean;
    readonly bounded: true;
    readonly inputBytes: number;
    readonly claims: readonly RenderableClaim[];
    readonly coverage: {
      readonly catalogSize: number;
      readonly excludedWithEvidence: number;
      readonly denominator: number;
      readonly observed: number;
      readonly unknown: number;
    };
    readonly trust: {
      readonly noCertification: string;
      readonly unknownLead: string;
    };
  };
}

const claimStates = new Set<string>([
  "EXPOSED_CONFIRMED",
  "EXPOSED_INDICATED",
  "EXPECTED_PUBLIC",
  "NOT_OBSERVED",
  "INCONCLUSIVE",
  "UNVERIFIABLE_WITHOUT",
  "NOT_APPLICABLE",
  "SUPPRESSED",
]);
const consequences = new Set<string>(["CRITICAL", "HIGH", "MODERATE", "LOW"]);
const redactions = new Set<string>(["NONE", "MASKED", "METADATA_ONLY"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isEvidence(value: unknown): value is RenderableEvidence {
  if (!isRecord(value) || !isRecord(value.recipe)) return false;
  return typeof value.summary === "string"
    && (value.fingerprint === undefined || typeof value.fingerprint === "string")
    && typeof value.recipe.source === "string"
    && typeof value.recipe.selector === "string"
    && typeof value.recipe.transformation === "string"
    && typeof value.redaction === "string"
    && redactions.has(value.redaction)
    && typeof value.observedAt === "string"
    && typeof value.expiresAt === "string"
    && typeof value.catalogVersion === "string"
    && typeof value.freshness === "string";
}

function isRenderableClaim(value: unknown): value is RenderableClaim {
  if (!isRecord(value) || !isRecord(value.check) || !Array.isArray(value.evidence)) return false;
  if (
    typeof value.checkId !== "string"
    || typeof value.state !== "string"
    || !claimStates.has(value.state)
    || typeof value.check.title !== "string"
    || typeof value.check.businessConsequence !== "string"
    || typeof value.check.consequence !== "string"
    || !consequences.has(value.check.consequence)
    || !value.evidence.every(isEvidence)
    || (value.limitation !== undefined && typeof value.limitation !== "string")
  ) return false;

  if (value.applicabilityEvidence === undefined) return true;
  return isRecord(value.applicabilityEvidence)
    && typeof value.applicabilityEvidence.reason === "string"
    && isEvidence(value.applicabilityEvidence.evidence);
}

function isObservationResponse(value: unknown): value is ObservationResponse {
  if (!isRecord(value) || value.ok !== true) return false;
  if (!isRecord(value.run) || !isRecord(value.run.provenance)) return false;
  if (
    typeof value.run.subject !== "string"
    || !["COMPLETED", "INCONCLUSIVE"].includes(String(value.run.state))
    || typeof value.run.stateChangedAt !== "string"
    || value.run.provenance.kind !== "REAL"
    || !["USER_SUPPLIED", "AUTHORIZED_RANGE"].includes(String(value.run.provenance.acquisition))
  ) return false;

  if (
    !isRecord(value.catalog)
    || typeof value.catalog.version !== "string"
    || typeof value.catalog.size !== "number"
  ) return false;

  if (!isRecord(value.result) || !isRecord(value.result.coverage) || !isRecord(value.result.trust)) {
    return false;
  }
  const coverageKeys = ["catalogSize", "excludedWithEvidence", "denominator", "observed", "unknown"];
  return typeof value.result.headline === "string"
    && typeof value.result.complete === "boolean"
    && value.result.bounded === true
    && typeof value.result.inputBytes === "number"
    && Array.isArray(value.result.claims)
    && value.result.claims.every(isRenderableClaim)
    && coverageKeys.every((key) => typeof value.result.coverage[key] === "number")
    && typeof value.result.trust.noCertification === "string"
    && typeof value.result.trust.unknownLead === "string";
}

function apiErrorMessage(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "The check failed without producing a result.";
  const error = (payload as { readonly error?: unknown }).error;
  if (!error || typeof error !== "object") return "The check failed without producing a result.";
  const message = (error as { readonly message?: unknown }).message;
  return typeof message === "string" && message.trim()
    ? message
    : "The check failed without producing a result.";
}

const consequenceOrder: Readonly<Record<Consequence, number>> = {
  CRITICAL: 0,
  HIGH: 1,
  MODERATE: 2,
  LOW: 3,
};

const stateLabels: Readonly<Record<ClaimState, string>> = {
  EXPOSED_CONFIRMED: "Exposed — confirmed",
  EXPOSED_INDICATED: "Exposed — indicated",
  EXPECTED_PUBLIC: "Expected public",
  NOT_OBSERVED: "Condition not observed",
  INCONCLUSIVE: "Inconclusive",
  UNVERIFIABLE_WITHOUT: "Unknown — additional access required",
  NOT_APPLICABLE: "Not applicable — evidence backed",
  SUPPRESSED: "Suppressed",
};

function ClaimCard({ claim }: { claim: RenderableClaim }) {
  const evidence = claim.applicabilityEvidence
    ? [...claim.evidence, claim.applicabilityEvidence.evidence]
    : [...claim.evidence];

  return (
    <article className="real-claim-card">
      <div className="claim-card-heading">
        <span className={`claim-state claim-state-${claim.state.toLowerCase().replaceAll("_", "-")}`}>
          {stateLabels[claim.state]}
        </span>
        <span className={`consequence consequence-${claim.check.consequence.toLowerCase()}`}>
          {claim.check.consequence}
        </span>
      </div>
      <h3>{claim.check.title}</h3>
      <dl className="result-details">
        <div><dt>Why it matters</dt><dd>{claim.check.businessConsequence}</dd></div>
        <div>
          <dt>Evidence returned</dt>
          <dd>
            {evidence.length > 0 ? (
              <ol className="evidence-records">
                {evidence.map((item, index) => (
                  <li key={`${item.fingerprint ?? item.observedAt}-${index}`}>
                    <p>{item.summary}</p>
                    <dl>
                      <div><dt>Redaction</dt><dd>{item.redaction}</dd></div>
                      <div><dt>Fingerprint</dt><dd><code>{item.fingerprint ?? "Not retained"}</code></dd></div>
                      <div><dt>Recipe</dt><dd><code>{item.recipe.source} · {item.recipe.selector} · {item.recipe.transformation}</code></dd></div>
                      <div><dt>Observed</dt><dd><time dateTime={item.observedAt}>{item.observedAt}</time></dd></div>
                      <div><dt>Freshness</dt><dd>{item.freshness}; expires <time dateTime={item.expiresAt}>{item.expiresAt}</time></dd></div>
                      <div><dt>Catalog</dt><dd>v{item.catalogVersion}</dd></div>
                    </dl>
                  </li>
                ))}
              </ol>
            ) : (
              <p>No evidence was returned for this claim.</p>
            )}
          </dd>
        </div>
        {claim.applicabilityEvidence ? (
          <div><dt>Applicability</dt><dd>{claim.applicabilityEvidence.reason}</dd></div>
        ) : null}
        <div>
          <dt>Scope & limitation</dt>
          <dd>{claim.limitation ?? "Bounded to the single acquired public response."}</dd>
        </div>
      </dl>
    </article>
  );
}

function ResultExperience({ response }: { response: ObservationResponse }) {
  const unknownStates = new Set<ClaimState>(["UNVERIFIABLE_WITHOUT", "INCONCLUSIVE"]);
  const unknowns = response.result.claims
    .filter((claim) => unknownStates.has(claim.state))
    .sort((left, right) =>
      consequenceOrder[left.check.consequence] - consequenceOrder[right.check.consequence],
    );
  const observations = response.result.claims.filter((claim) => !unknownStates.has(claim.state));
  const acquisition = response.run.provenance.acquisition === "USER_SUPPLIED"
    ? "user-supplied response text"
    : "exact consented range target";

  return (
    <section className="result-experience real-result" aria-labelledby="result-heading">
      <header className={`scope-headline ${response.result.complete ? "" : "scope-inconclusive"}`}>
        <p className="eyebrow">Current-session observation · real evidence</p>
        <h2 id="result-heading">
          {response.result.complete ? response.result.headline : `INCONCLUSIVE — ${response.result.headline}`}
        </h2>
        <p>
          Scope: one response from <code>{response.run.subject}</code>, acquired as {acquisition}. No crawl,
          form submission, private route, repository, database, or control plane was examined.
        </p>
        <p>{response.result.trust.unknownLead}</p>
      </header>

      <section className="result-group unknowns-first" aria-labelledby="real-unknowns-heading">
        <div className="group-heading">
          <span>01</span>
          <div><p className="eyebrow">Limits lead</p><h2 id="real-unknowns-heading">High-consequence unknowns and inconclusive checks</h2></div>
        </div>
        <div className="result-grid real-result-grid">
          {unknowns.map((claim) => <ClaimCard key={claim.checkId} claim={claim} />)}
        </div>
      </section>

      <section className="result-group observations-after" aria-labelledby="real-observations-heading">
        <div className="group-heading">
          <span>02</span>
          <div><p className="eyebrow">Then bounded outcomes</p><h2 id="real-observations-heading">What the response checks returned</h2></div>
        </div>
        <div className="result-grid real-result-grid">
          {observations.map((claim) => <ClaimCard key={claim.checkId} claim={claim} />)}
        </div>
      </section>

      <section className="coverage-panel" aria-label="Coverage summary">
        <div><p className="eyebrow">Coverage, not a score</p><h2>Named catalog coverage for this one response.</h2></div>
        <dl>
          <div><dt>{response.result.coverage.unknown}</dt><dd>checks remain unknown or inconclusive</dd></div>
          <div><dt>{response.result.coverage.observed}</dt><dd>named checks returned bounded outcomes</dd></div>
          <div><dt>{response.result.coverage.denominator}</dt><dd>checks in the applicable denominator</dd></div>
          <div><dt>{response.result.coverage.excludedWithEvidence}</dt><dd>excluded only with applicability evidence</dd></div>
        </dl>
      </section>

      <dl className="result-metadata" aria-label="Observation metadata">
        <div><dt>Run state</dt><dd>{response.run.state}</dd></div>
        <div><dt>Observed</dt><dd><time dateTime={response.run.stateChangedAt}>{response.run.stateChangedAt}</time></dd></div>
        <div><dt>Catalog version</dt><dd>v{response.catalog.version}</dd></div>
        <div><dt>Catalog size</dt><dd>{response.catalog.size} named checks</dd></div>
        <div><dt>Analyzed input</dt><dd>{response.result.inputBytes} bytes</dd></div>
      </dl>
      <p className="certification-note">{response.result.trust.noCertification} No signed record was created.</p>
    </section>
  );
}

export default function CheckClient() {
  const [mode, setMode] = useState<CheckMode>("paste");
  const [sourceUrl, setSourceUrl] = useState(DEFAULT_PASTED_SOURCE_URL);
  const [rawResponse, setRawResponse] = useState("");
  const [result, setResult] = useState<ObservationResponse | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const requestSequence = useRef(0);
  const activeController = useRef<AbortController | null>(null);

  function resetForMode(nextMode: CheckMode) {
    requestSequence.current += 1;
    activeController.current?.abort();
    activeController.current = null;
    setMode(nextMode);
    setResult(null);
    setError("");
    setIsLoading(false);
  }

  async function requestObservation(endpoint: "/api/analyze" | "/api/scan", payload: unknown) {
    if (isLoading || activeController.current) return;

    const requestId = requestSequence.current + 1;
    requestSequence.current = requestId;
    activeController.current?.abort();
    const controller = new AbortController();
    activeController.current = controller;

    setResult(null);
    setError("");
    setIsLoading(true);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      let body: unknown;
      try {
        body = await response.json() as unknown;
      } catch {
        body = null;
      }
      if (requestSequence.current !== requestId) return;
      if (!response.ok || !isObservationResponse(body)) {
        setError(apiErrorMessage(body));
        return;
      }
      setResult(body);
    } catch (caught) {
      if (isRecord(caught) && caught.name === "AbortError") return;
      if (requestSequence.current !== requestId) return;
      setError("The check service could not be reached. No claims or coverage were produced.");
    } finally {
      if (requestSequence.current === requestId) {
        setIsLoading(false);
        activeController.current = null;
      }
    }
  }

  function submitPaste(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading || activeController.current) return;

    let parsed;
    try {
      parsed = parseRawHttpResponse(rawResponse, sourceUrl);
    } catch (caught) {
      requestSequence.current += 1;
      activeController.current?.abort();
      activeController.current = null;
      setResult(null);
      setIsLoading(false);
      setError(
        caught instanceof HttpResponseParseError
          ? caught.message
          : "The pasted response could not be parsed. No result was produced.",
      );
      return;
    }
    void requestObservation("/api/analyze", parsed);
  }

  function submitRange() {
    if (isLoading || activeController.current) return;
    void requestObservation("/api/scan", { url: RANGE_URL });
  }

  const liveMessage = isLoading
    ? mode === "paste" ? "Analyzing the supplied response…" : "Inspecting the consented range…"
    : result
      ? result.result.complete
        ? "Observation complete. Read the bounded result below."
        : "Observation inconclusive. No reassuring absence claim was produced."
      : error
        ? "The check did not produce a result. Review the error below and retry when ready."
        : "No check has run. Nothing is sent until you explicitly start a check.";

  return (
    <>
      <section className="check-workbench" aria-label="Run a bounded public-response check">
        <div className="mode-tabs" role="group" aria-label="Inspection mode">
          <button type="button" aria-pressed={mode === "paste"} onClick={() => resetForMode("paste")}>
            <ClipboardPaste size={18} aria-hidden="true" />Paste a response
          </button>
          <button type="button" aria-pressed={mode === "range"} onClick={() => resetForMode("range")}>
            <Globe2 size={18} aria-hidden="true" />Authorized range
          </button>
        </div>

        {mode === "paste" ? (
          <form className="mode-panel" onSubmit={submitPaste} aria-busy={isLoading}>
            <label htmlFor="source-url">Source URL <span className="optional-label">(optional)</span></label>
            <p className="field-help">Used only as observation context. The reserved <code>.invalid</code> default is safe when the real source is unknown.</p>
            <input id="source-url" type="url" value={sourceUrl} maxLength={2_048} onChange={(event) => setSourceUrl(event.target.value)} />
            <label htmlFor="response-input">Raw HTTP status, headers, and optional body</label>
            <p className="field-help">Repeated header lines are preserved. Client bounds are checked before any request is sent.</p>
            <textarea
              id="response-input"
              value={rawResponse}
              onChange={(event) => setRawResponse(event.target.value)}
              maxLength={MAX_RAW_RESPONSE_BYTES}
              placeholder={"HTTP/1.1 200 OK\nContent-Type: text/html; charset=utf-8\n\n<!doctype html>…"}
              rows={14}
              spellCheck={false}
            />
            <p className="data-handling-note">Do not paste passwords, private keys, customer records, or other sensitive data.</p>
            <div className="form-footer">
              <p>No network request is made to the source URL. Only this text is submitted for deterministic analysis.</p>
              <button className="button button-ink" type="submit" aria-disabled={isLoading} aria-controls="check-result">
                {isLoading ? "Analyzing…" : "Analyze supplied response"}
              </button>
            </div>
          </form>
        ) : (
          <section className="mode-panel" aria-labelledby="range-heading" aria-busy={isLoading}>
            <h2 id="range-heading" className="form-heading">Exact consented range target</h2>
            <p className="field-help">This mode provides no arbitrary URL control. The server refuses any target outside its committed allowlist before egress.</p>
            <div className="authorization-note"><strong>Authorized target</strong><span><code>{RANGE_URL}</code></span></div>
            <div className="form-footer">
              <p>One bounded response · strict redirect, byte, request, DNS, and time controls.</p>
              <button className="button button-ink" type="button" onClick={submitRange} aria-disabled={isLoading} aria-controls="check-result">
                {isLoading ? "Inspecting…" : "Inspect consented range"}
              </button>
            </div>
          </section>
        )}

        <p className="check-live-status" aria-live="polite" aria-atomic="true">{liveMessage}</p>
        {error ? <p className="check-error" role="alert">{error}</p> : null}
      </section>

      <div id="check-result">{result ? <ResultExperience response={result} /> : null}</div>
    </>
  );
}
