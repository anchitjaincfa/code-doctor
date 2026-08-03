export type AcquisitionProvenance = "pasted-response" | "allowlisted-live";

export type AcquisitionFailureCode =
  | "INVALID_INPUT"
  | "UNSUPPORTED_SCHEME"
  | "USERINFO_NOT_ALLOWED"
  | "PORT_NOT_ALLOWED"
  | "IP_LITERAL_NOT_ALLOWED"
  | "SPECIAL_USE_HOST_NOT_ALLOWED"
  | "TARGET_NOT_AUTHORIZED"
  | "ADDRESS_NOT_PUBLIC"
  | "DNS_FAILED"
  | "REQUEST_LIMIT_EXCEEDED"
  | "REDIRECT_LIMIT_EXCEEDED"
  | "BYTE_LIMIT_EXCEEDED"
  | "TIME_BUDGET_EXCEEDED"
  | "RESPONSE_INVALID"
  | "CAPTURE_FAILED"
  | "DOMAIN_PROOF_REQUIRED";

export class AcquisitionFailure extends Error {
  constructor(
    readonly code: AcquisitionFailureCode,
    message: string,
    readonly disposition: "REFUSED" | "INCONCLUSIVE",
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "AcquisitionFailure";
  }
}

export interface CapturedResponse {
  provenance: AcquisitionProvenance;
  requestedUrl: string;
  finalUrl: string;
  status: number;
  headers: Readonly<Record<string, readonly string[]>>;
  body: string;
  observedAt: string;
  redirects: readonly string[];
  bytesRead: number;
}

export interface PassiveObservation {
  kind: "PASSIVE_RESPONSE_CAPTURE";
  provenance: AcquisitionProvenance;
  observedAt: string;
  scope: {
    requestedUrl: string;
    finalUrl: string;
    status: number;
    headerNames: readonly string[];
    bodyBytes: number;
    redirectCount: number;
  };
  limitation: "This is one passive HTTP response. It is not a security certification.";
}

export function toPassiveObservation(capture: CapturedResponse): PassiveObservation {
  return {
    kind: "PASSIVE_RESPONSE_CAPTURE",
    provenance: capture.provenance,
    observedAt: capture.observedAt,
    scope: {
      requestedUrl: capture.requestedUrl,
      finalUrl: capture.finalUrl,
      status: capture.status,
      headerNames: Object.keys(capture.headers).sort(),
      bodyBytes: capture.bytesRead,
      redirectCount: capture.redirects.length,
    },
    limitation: "This is one passive HTTP response. It is not a security certification.",
  };
}
