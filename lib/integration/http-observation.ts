import { randomUUID } from "node:crypto";
import { Buffer } from "node:buffer";
import {
  AcquisitionFailure,
  authorizeCommittedTarget,
  captureAllowlistedResponse,
  capturePastedResponse,
  normalizeTarget,
  toPassiveObservation,
  type CapturedResponse,
  type LiveCaptureDependencies,
  type PassiveObservation,
  type PastedResponseInput,
} from "../acquisition";
import {
  CATALOG_V1,
  CATALOG_VERSION,
  PASSIVE_HTTP_CHECKS,
  getCatalogCheck,
  type CatalogCheck,
  type CatalogCheckId,
} from "../catalog";
import {
  analyzeHttpObservation,
  type AnalyzerResult,
  type HttpObservationInput,
} from "../analyzer";
import {
  TRUST_COPY,
  claimFromObservation,
  computeCoverage,
  createRealRun,
  deriveResultHeadline,
  evidenceFreshness,
  transitionRun,
  type ApplicabilityEvidence,
  type Claim,
  type Coverage,
  type Evidence,
  type Freshness,
  type Run,
  type Suppression,
} from "../kernel";

type LiveCapture = (
  rawUrl: string,
  dependencies?: LiveCaptureDependencies,
) => Promise<CapturedResponse>;

type Analyzer = (input: HttpObservationInput) => AnalyzerResult;

export interface ObservationOrchestratorDependencies {
  readonly now?: () => Date;
  readonly idFactory?: () => string;
  readonly analyze?: Analyzer;
  readonly captureLive?: LiveCapture;
  readonly live?: LiveCaptureDependencies;
}

export interface RenderableEvidence extends Evidence {
  readonly freshness: Freshness;
}

export interface RenderableApplicabilityEvidence {
  readonly reason: string;
  readonly evidence: RenderableEvidence;
}

export interface RenderableClaim {
  readonly checkId: CatalogCheckId;
  readonly state: Claim["state"];
  readonly provenanceKind: Claim["provenanceKind"];
  readonly check: CatalogCheck;
  readonly evidence: readonly RenderableEvidence[];
  readonly limitation?: string;
  readonly applicabilityEvidence?: RenderableApplicabilityEvidence;
  readonly suppression?: Suppression;
}

export interface ObservationSuccess {
  readonly ok: true;
  readonly run: Run;
  readonly acquisition: PassiveObservation;
  readonly catalog: {
    readonly version: typeof CATALOG_VERSION;
    readonly size: number;
    readonly checks: readonly CatalogCheck[];
  };
  readonly result: {
    readonly headline: string;
    readonly complete: boolean;
    readonly bounded: true;
    readonly inputBytes: number;
    readonly claims: readonly RenderableClaim[];
    readonly coverage: Coverage;
    readonly trust: {
      readonly noCertification: string;
      readonly unknownLead: string;
    };
  };
}

export class ObservationRunFailure extends Error {
  constructor(
    readonly run: Run,
    readonly failure: unknown,
  ) {
    super(failure instanceof Error ? failure.message : "Observation run failed.");
    this.name = "ObservationRunFailure";
  }
}

function currentDate(dependencies: ObservationOrchestratorDependencies): Date {
  const value = dependencies.now?.() ?? new Date();
  const copy = new Date(value);
  if (Number.isNaN(copy.getTime())) throw new Error("Observation clock returned an invalid date.");
  return copy;
}

function transitionToExecution(run: Run, changedAt: string): Run {
  const authorized = transitionRun(run, "AUTHORIZED", changedAt);
  const budgeted = transitionRun(authorized, "BUDGETED", changedAt);
  return transitionRun(budgeted, "EXECUTING", changedAt);
}

function failureState(error: unknown): "INCONCLUSIVE" | "REFUSED" | "FAILED" {
  if (!(error instanceof AcquisitionFailure)) return "FAILED";
  return error.disposition === "REFUSED" ? "REFUSED" : "INCONCLUSIVE";
}

function failExecutingRun(
  run: Run,
  error: unknown,
  dependencies: ObservationOrchestratorDependencies,
): ObservationRunFailure {
  const failed = transitionRun(run, failureState(error), currentDate(dependencies).toISOString());
  return new ObservationRunFailure(failed, error);
}

function captureIsComplete(capture: CapturedResponse): boolean {
  const partial = capture as CapturedResponse & {
    readonly truncated?: boolean;
    readonly observationComplete?: boolean;
  };
  const bodyBytes = Buffer.byteLength(capture.body, "utf8");
  const invalid =
    !Number.isInteger(capture.status) ||
    capture.status < 100 ||
    capture.status > 599 ||
    !Number.isSafeInteger(capture.bytesRead) ||
    capture.bytesRead < bodyBytes ||
    Number.isNaN(Date.parse(capture.observedAt));

  if (invalid) {
    throw new AcquisitionFailure(
      "RESPONSE_INVALID",
      "Acquisition did not produce a structurally valid response observation.",
      "INCONCLUSIVE",
    );
  }
  if (partial.truncated === true || partial.observationComplete === false) {
    throw new AcquisitionFailure(
      "RESPONSE_INVALID",
      "Acquisition reported an incomplete response observation.",
      "INCONCLUSIVE",
    );
  }
  if (capture.provenance === "pasted-response" || partial.observationComplete === true) {
    return true;
  }

  if ([204, 205, 304].includes(capture.status)) return bodyBytes === 0;
  const contentLength = capture.headers["content-length"];
  if (contentLength?.length !== 1 || !/^(?:0|[1-9]\d*)$/.test(contentLength[0])) {
    return false;
  }
  const declaredBytes = Number(contentLength[0]);
  return Number.isSafeInteger(declaredBytes) && declaredBytes === bodyBytes;
}

export function capturedResponseToHttpObservation(
  capture: CapturedResponse,
): HttpObservationInput {
  const observationComplete = captureIsComplete(capture);
  return Object.freeze({
    initialUrl: capture.requestedUrl,
    finalUrl: capture.finalUrl,
    status: capture.status,
    headers: capture.headers,
    html: capture.body,
    bodyAvailable: true,
    observationComplete,
    truncated: false,
    observedAt: capture.observedAt,
  });
}

function renderEvidence(evidence: Evidence, now: string): RenderableEvidence {
  return Object.freeze({
    ...evidence,
    freshness: evidenceFreshness(evidence, now),
  });
}

function renderApplicabilityEvidence(
  applicability: ApplicabilityEvidence,
  now: string,
): RenderableApplicabilityEvidence {
  return Object.freeze({
    reason: applicability.reason,
    evidence: renderEvidence(applicability.evidence, now),
  });
}

function renderClaim(claim: Claim, now: string): RenderableClaim {
  return Object.freeze({
    checkId: claim.checkId,
    state: claim.state,
    provenanceKind: claim.provenanceKind,
    check: getCatalogCheck(claim.checkId),
    evidence: Object.freeze(claim.evidence.map((item) => renderEvidence(item, now))),
    limitation: claim.limitation,
    applicabilityEvidence: claim.applicabilityEvidence
      ? renderApplicabilityEvidence(claim.applicabilityEvidence, now)
      : undefined,
    suppression: claim.suppression,
  });
}

function analysisCompletedEveryPassiveCheck(analysis: AnalyzerResult): boolean {
  const byId = new Map(analysis.observations.map((observation) => [observation.checkId, observation]));
  return PASSIVE_HTTP_CHECKS.every((check) => {
    const observation = byId.get(check.id);
    return observation !== undefined && observation.outcome !== "INCONCLUSIVE";
  });
}

function completeSuccessfulCapture(
  executingRun: Run,
  capture: CapturedResponse,
  dependencies: ObservationOrchestratorDependencies,
): ObservationSuccess {
  const input = capturedResponseToHttpObservation(capture);
  const analysis = (dependencies.analyze ?? analyzeHttpObservation)(input);
  const terminalState = analysisCompletedEveryPassiveCheck(analysis)
    ? "COMPLETED"
    : "INCONCLUSIVE";
  const responseTime = currentDate(dependencies).toISOString();
  const terminalRun = transitionRun(executingRun, terminalState, responseTime);
  const claims = Object.freeze(
    analysis.observations.map((observation) => claimFromObservation(terminalRun, observation)),
  );
  const coverage = computeCoverage(claims);
  const renderableClaims = Object.freeze(claims.map((claim) => renderClaim(claim, responseTime)));

  return Object.freeze({
    ok: true,
    run: terminalRun,
    acquisition: toPassiveObservation(capture),
    catalog: Object.freeze({
      version: CATALOG_VERSION,
      size: CATALOG_V1.length,
      checks: CATALOG_V1,
    }),
    result: Object.freeze({
      headline: deriveResultHeadline(terminalRun, claims),
      complete: terminalRun.state === "COMPLETED",
      bounded: true,
      inputBytes: analysis.inputBytes,
      claims: renderableClaims,
      coverage,
      trust: Object.freeze({
        noCertification: TRUST_COPY.noCertification,
        unknownLead: TRUST_COPY.unknownLead,
      }),
    }),
  });
}

export function runPastedHttpObservation(
  input: PastedResponseInput,
  dependencies: ObservationOrchestratorDependencies = {},
): ObservationSuccess {
  const created = currentDate(dependencies);
  const capture = capturePastedResponse(input, created);
  const sourceHostname = new URL(capture.finalUrl).hostname;
  const subject = sourceHostname.endsWith(".invalid")
    ? "user-supplied-response"
    : sourceHostname;
  const planned = createRealRun({
    id: dependencies.idFactory?.() ?? randomUUID(),
    subject,
    acquisition: "USER_SUPPLIED",
    authorizationRecord: "user-supplied-response",
    createdAt: created.toISOString(),
  });
  const executing = transitionToExecution(planned, created.toISOString());

  try {
    if (capture.provenance !== "pasted-response") {
      throw new Error("Pasted observation returned the wrong acquisition provenance.");
    }
    return completeSuccessfulCapture(executing, capture, dependencies);
  } catch (error) {
    throw failExecutingRun(executing, error, dependencies);
  }
}

export async function runLiveHttpObservation(
  rawUrl: string,
  dependencies: ObservationOrchestratorDependencies = {},
): Promise<ObservationSuccess> {
  const target = normalizeTarget(rawUrl);
  authorizeCommittedTarget(target, dependencies.live?.allowlist);

  const created = currentDate(dependencies);
  const planned = createRealRun({
    id: dependencies.idFactory?.() ?? randomUUID(),
    subject: target.hostname,
    acquisition: "AUTHORIZED_RANGE",
    authorizationRecord:
      "committed-live-target:" + target.hostname + ":" + String(target.port),
    createdAt: created.toISOString(),
  });
  const executing = transitionToExecution(planned, created.toISOString());

  try {
    const capture = await (dependencies.captureLive ?? captureAllowlistedResponse)(
      target.url.toString(),
      dependencies.live,
    );
    if (capture.provenance !== "allowlisted-live") {
      throw new Error("Live observation returned the wrong acquisition provenance.");
    }
    return completeSuccessfulCapture(executing, capture, dependencies);
  } catch (error) {
    throw failExecutingRun(executing, error, dependencies);
  }
}
