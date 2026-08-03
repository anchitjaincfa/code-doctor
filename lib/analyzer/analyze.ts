import { CATALOG_V1, PASSIVE_HTTP_CHECKS, type CatalogCheckId } from "../catalog";
import {
  createRealEvidence,
  type DomainObservation,
  type Evidence,
  type EvidenceRecipe,
  type ObservationClassification,
} from "../kernel";
import { ANALYZER_LIMITS, type AnalyzerResult, type HttpObservationInput } from "./types";
import { detectInlineSecretSignals } from "./redaction";

type Headers = ReadonlyMap<string, readonly string[]>;

function normalizedHeaders(input: HttpObservationInput["headers"]): Headers {
  const result = new Map<string, readonly string[]>();
  for (const [name, raw] of Object.entries(input.headers)) {
    if (raw === undefined) continue;
    result.set(name.toLowerCase(), Object.freeze(typeof raw === "string" ? [raw] : [...raw]));
  }
  return result;
}

function one(headers: Headers, name: string): string | undefined {
  return headers.get(name)?.join(", ");
}

function expiry(input: HttpObservationInput): string {
  if (input.expiresAt) return input.expiresAt;
  const observed = Date.parse(input.observedAt);
  if (Number.isNaN(observed)) throw new Error("observedAt must be an ISO timestamp");
  return new Date(observed + 7 * 24 * 60 * 60 * 1000).toISOString();
}

function analyzerEvidence(
  input: HttpObservationInput,
  summary: string,
  recipe: EvidenceRecipe,
  redaction: Evidence["redaction"] = "METADATA_ONLY",
  fingerprint?: string,
): Evidence {
  return createRealEvidence({
    summary,
    fingerprint,
    recipe,
    redaction,
    observedAt: input.observedAt,
    expiresAt: expiry(input),
  });
}

function observed(
  checkId: CatalogCheckId,
  classification: ObservationClassification,
  evidence: Evidence,
  limitation?: string,
): DomainObservation {
  return { checkId, outcome: "CONDITION_OBSERVED", classification, evidence: [evidence], limitation };
}

function absent(checkId: CatalogCheckId, evidence: Evidence, limitation?: string): DomainObservation {
  return { checkId, outcome: "CONDITION_NOT_OBSERVED", evidence: [evidence], limitation };
}

function inconclusive(checkId: CatalogCheckId, limitation: string): DomainObservation {
  return { checkId, outcome: "INCONCLUSIVE", limitation };
}

function urlProtocol(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    return new URL(value).protocol;
  } catch {
    return undefined;
  }
}

function inputSize(input: HttpObservationInput): { headerBytes: number; htmlBytes: number; total: number } {
  const headerBytes = Buffer.byteLength(JSON.stringify(input.headers), "utf8");
  const htmlBytes = Buffer.byteLength(input.html ?? "", "utf8");
  return { headerBytes, htmlBytes, total: headerBytes + htmlBytes };
}

export function analyzeHttpObservation(input: HttpObservationInput): AnalyzerResult {
  const sizes = inputSize(input);
  const invalidUrlSize =
    input.initialUrl.length > ANALYZER_LIMITS.maxUrlCharacters ||
    (input.finalUrl?.length ?? 0) > ANALYZER_LIMITS.maxUrlCharacters;
  const outOfBounds =
    sizes.headerBytes > ANALYZER_LIMITS.maxHeaderBytes ||
    sizes.htmlBytes > ANALYZER_LIMITS.maxHtmlBytes ||
    invalidUrlSize;

  if (!input.observationComplete || input.truncated || outOfBounds) {
    const reason = outOfBounds
      ? "Input exceeded the bounded analyzer limits; no condition was decided."
      : input.truncated
        ? "The supplied response was truncated; no absence claim is available."
        : "The response observation was incomplete; no absence claim is available.";
    return Object.freeze({
      observations: Object.freeze([
        ...PASSIVE_HTTP_CHECKS.map((entry) => inconclusive(entry.id, reason)),
        ...CATALOG_V1.filter((entry) => !entry.observableFromPassiveResponse).map((entry) => ({
          checkId: entry.id,
          outcome: "UNVERIFIABLE_WITHOUT" as const,
          limitation: entry.unknownWithout ?? "additional authorized evidence",
        })),
      ]),
      bounded: true,
      inputBytes: sizes.total,
    });
  }

  const headers = normalizedHeaders(input.headers);
  const observations: DomainObservation[] = [];
  const initialProtocol = urlProtocol(input.initialUrl);
  const finalProtocol = urlProtocol(input.finalUrl ?? input.initialUrl);
  const urlEv = (summary: string) =>
    analyzerEvidence(input, summary, {
      source: "RESPONSE_URL",
      selector: "initialUrl/finalUrl",
      transformation: "Parse URL protocol only",
    });

  if (!finalProtocol) {
    observations.push(inconclusive("TLS_TRANSPORT", "The final URL could not be parsed."));
  } else if (finalProtocol === "https:") {
    observations.push(absent("TLS_TRANSPORT", urlEv("The final observed URL used HTTPS.")));
  } else {
    observations.push(observed("TLS_TRANSPORT", "CONFIRMED", urlEv("The final observed URL did not use HTTPS.")));
  }

  if (!initialProtocol || !finalProtocol) {
    observations.push(inconclusive("HTTP_UPGRADE", "The supplied URL record could not be parsed."));
  } else if (initialProtocol === "https:") {
    const evidence = urlEv("The supplied observation began with HTTPS.");
    observations.push({
      checkId: "HTTP_UPGRADE",
      outcome: "NOT_APPLICABLE",
      applicabilityEvidence: { reason: "No initial HTTP request was supplied.", evidence },
    });
  } else if (initialProtocol === "http:" && finalProtocol === "https:") {
    observations.push(absent("HTTP_UPGRADE", urlEv("The supplied HTTP request ended at an HTTPS URL.")));
  } else {
    observations.push(observed("HTTP_UPGRADE", "INDICATED", urlEv("The supplied HTTP request did not end at an HTTPS URL.")));
  }

  const headerEv = (summary: string, selector: string) =>
    analyzerEvidence(input, summary, {
      source: "RESPONSE_HEADER",
      selector,
      transformation: "Case-insensitive header-name lookup; values summarized without storage",
    });

  const hsts = one(headers, "strict-transport-security");
  if (finalProtocol !== "https:") {
    const evidence = urlEv("HSTS applies only to an HTTPS response; this final URL was not HTTPS.");
    observations.push({
      checkId: "HSTS",
      outcome: "NOT_APPLICABLE",
      applicabilityEvidence: { reason: "The final response was not HTTPS.", evidence },
    });
  } else if (!hsts || !/max-age\s*=\s*[1-9]\d*/i.test(hsts)) {
    observations.push(observed("HSTS", "INDICATED", headerEv("An effective HSTS max-age was not observed.", "strict-transport-security")));
  } else {
    observations.push(absent("HSTS", headerEv("An effective HSTS max-age was observed.", "strict-transport-security")));
  }

  const csp = one(headers, "content-security-policy");
  if (!csp || /(?:'unsafe-inline'|'unsafe-eval'|default-src\s+\*)/i.test(csp)) {
    observations.push(observed("CSP", "INDICATED", headerEv("Content-Security-Policy was absent or contained a high-risk directive.", "content-security-policy")));
  } else {
    observations.push(absent("CSP", headerEv("Content-Security-Policy was present without a cataloged high-risk directive.", "content-security-policy")));
  }

  const xfo = one(headers, "x-frame-options");
  const frameAncestors = csp && /(?:^|;)\s*frame-ancestors\s+/i.test(csp);
  if (!frameAncestors && !/^(?:deny|sameorigin)$/i.test(xfo?.trim() ?? "")) {
    observations.push(observed("CLICKJACKING", "INDICATED", headerEv("No recognized framing control was observed.", "content-security-policy,x-frame-options")));
  } else {
    observations.push(absent("CLICKJACKING", headerEv("A recognized framing control was observed.", "content-security-policy,x-frame-options")));
  }

  const xcto = one(headers, "x-content-type-options");
  if (xcto?.trim().toLowerCase() !== "nosniff") {
    observations.push(observed("X_CONTENT_TYPE_OPTIONS", "INDICATED", headerEv("X-Content-Type-Options: nosniff was not observed.", "x-content-type-options")));
  } else {
    observations.push(absent("X_CONTENT_TYPE_OPTIONS", headerEv("X-Content-Type-Options: nosniff was observed.", "x-content-type-options")));
  }

  const referrer = one(headers, "referrer-policy")?.trim().toLowerCase();
  if (!referrer || referrer === "unsafe-url") {
    observations.push(observed("REFERRER_POLICY", "INDICATED", headerEv("Referrer-Policy was absent or broad.", "referrer-policy")));
  } else {
    observations.push(absent("REFERRER_POLICY", headerEv("An explicit Referrer-Policy was observed.", "referrer-policy")));
  }

  if (!one(headers, "permissions-policy")) {
    observations.push(observed("PERMISSIONS_POLICY", "INDICATED", headerEv("Permissions-Policy was not observed.", "permissions-policy")));
  } else {
    observations.push(absent("PERMISSIONS_POLICY", headerEv("Permissions-Policy was observed.", "permissions-policy")));
  }

  const acao = one(headers, "access-control-allow-origin")?.trim();
  const acac = one(headers, "access-control-allow-credentials")?.trim().toLowerCase() === "true";
  if (acac && acao === "*") {
    observations.push(observed("CORS", "INDICATED", headerEv("Wildcard origin and credential allowance appeared together; browser enforcement may reject this exact combination.", "access-control-allow-origin,access-control-allow-credentials"), "A single response does not establish origin reflection across requests."));
  } else if (acac && input.requestOrigin && acao === input.requestOrigin) {
    observations.push(observed("CORS", "CONFIRMED", headerEv("The supplied request origin was allowed together with credentials.", "access-control-allow-origin,access-control-allow-credentials"), "Only the supplied origin and response were observed."));
  } else {
    observations.push(absent("CORS", headerEv("No broad credentialed CORS combination was observed in this response.", "access-control-allow-origin,access-control-allow-credentials")));
  }

  const cookies = headers.get("set-cookie") ?? [];
  const weakCookies = cookies.filter((value) =>
    !/;\s*secure(?:;|$)/i.test(value) ||
    !/;\s*httponly(?:;|$)/i.test(value) ||
    !/;\s*samesite=(?:strict|lax|none)(?:;|$)/i.test(value),
  );
  if (weakCookies.length > 0) {
    observations.push(observed("COOKIE_ATTRIBUTES", "INDICATED", headerEv(`${weakCookies.length} Set-Cookie value(s) omitted one or more cataloged attributes; names and values were discarded.`, "set-cookie")));
  } else {
    observations.push(absent("COOKIE_ATTRIBUTES", headerEv(cookies.length === 0 ? "No Set-Cookie header was present." : "All observed Set-Cookie values included Secure, HttpOnly, and SameSite.", "set-cookie")));
  }

  const disclosureNames = ["server", "x-powered-by", "x-aspnet-version"].filter((name) => headers.has(name));
  if (disclosureNames.length > 0) {
    observations.push(observed("SERVER_DISCLOSURE", "INDICATED", headerEv(`Implementation disclosure header name(s) observed: ${disclosureNames.join(", ")}. Values were discarded.`, disclosureNames.join(","))));
  } else {
    observations.push(absent("SERVER_DISCLOSURE", headerEv("No cataloged implementation disclosure header was observed.", "server,x-powered-by,x-aspnet-version")));
  }

  if (!input.bodyAvailable) {
    observations.push(inconclusive("INLINE_HYDRATION", "The response body was not supplied."));
  } else {
    const signals = detectInlineSecretSignals(input.html ?? "");
    if (signals.length === 0) {
      observations.push(absent("INLINE_HYDRATION", analyzerEvidence(input, "No cataloged high-confidence secret shape was observed in the supplied body.", { source: "RESPONSE_BODY", selector: "inline text", transformation: "Match bounded high-confidence patterns; discard candidate values" })));
    } else {
      const rank = { CONFIRMED: 0, INDICATED: 1, EXPECTED_PUBLIC: 2 } as const;
      const signal = [...signals].sort((a, b) => rank[a.classification] - rank[b.classification])[0];
      observations.push(observed("INLINE_HYDRATION", signal.classification, analyzerEvidence(input, signal.summary, { source: "RESPONSE_BODY", selector: "inline text", transformation: "Classify shape or decode JWT role; hash then discard candidate value" }, "MASKED", signal.fingerprint), signal.classification === "EXPECTED_PUBLIC" ? "Row-level authorization was not observable from this response." : undefined));
    }
  }

  const mapHeader = headers.has("sourcemap") || headers.has("x-sourcemap");
  const mapBody = input.bodyAvailable && /[#@]\s*sourceMappingURL\s*=|sourceMappingURL\s*=/i.test(input.html ?? "");
  if (!input.bodyAvailable && !mapHeader) {
    observations.push(inconclusive("SOURCE_MAP_REFERENCE", "Neither a response body nor a source-map header was supplied."));
  } else if (mapHeader || mapBody) {
    observations.push(observed("SOURCE_MAP_REFERENCE", "INDICATED", analyzerEvidence(input, "A source-map reference was present. The referenced map was not requested and accessibility remains unknown.", { source: mapHeader ? "RESPONSE_HEADER" : "RESPONSE_BODY", selector: mapHeader ? "sourcemap,x-sourcemap" : "sourceMappingURL", transformation: "Detect reference presence only; do not fetch the reference" })));
  } else {
    observations.push(absent("SOURCE_MAP_REFERENCE", analyzerEvidence(input, "No source-map reference was observed in the supplied response.", { source: "RESPONSE_BODY", selector: "sourceMappingURL", transformation: "Detect reference presence only; do not fetch any URL" })));
  }

  observations.push(
    ...CATALOG_V1.filter((entry) => !entry.observableFromPassiveResponse).map((entry) => ({
      checkId: entry.id,
      outcome: "UNVERIFIABLE_WITHOUT" as const,
      limitation: entry.unknownWithout ?? "additional authorized evidence",
    })),
  );

  return Object.freeze({ observations: Object.freeze(observations), bounded: true, inputBytes: sizes.total });
}
