import { AcquisitionFailure, type AcquisitionFailureCode } from "./types";

export interface AcquisitionBudgets {
  readonly maxRequests: number;
  readonly maxRedirects: number;
  readonly maxBytes: number;
  readonly maxElapsedMs: number;
}

export const DEFAULT_ACQUISITION_BUDGETS: AcquisitionBudgets = Object.freeze({
  maxRequests: 4,
  maxRedirects: 3,
  maxBytes: 1_048_576,
  maxElapsedMs: 8_000,
});

export class BudgetLedger {
  private requests = 0;
  private redirects = 0;
  private bytes = 0;
  private readonly startedAt: number;

  constructor(
    readonly limits: AcquisitionBudgets = DEFAULT_ACQUISITION_BUDGETS,
    private readonly clock: () => number = Date.now,
  ) {
    this.startedAt = clock();
  }

  beginRequest(): void {
    this.checkTime();
    this.requests += 1;
    if (this.requests > this.limits.maxRequests) {
      throw new AcquisitionFailure("REQUEST_LIMIT_EXCEEDED", "Request budget exhausted.", "INCONCLUSIVE");
    }
  }

  followRedirect(): void {
    this.checkTime();
    this.redirects += 1;
    if (this.redirects > this.limits.maxRedirects) {
      throw new AcquisitionFailure("REDIRECT_LIMIT_EXCEEDED", "Redirect budget exhausted.", "INCONCLUSIVE");
    }
  }

  addBytes(count: number): void {
    this.checkTime();
    if (!Number.isSafeInteger(count) || count < 0 || this.bytes + count > this.limits.maxBytes) {
      throw new AcquisitionFailure("BYTE_LIMIT_EXCEEDED", "Decoded response byte budget exhausted.", "INCONCLUSIVE");
    }
    this.bytes += count;
  }

  checkTime(): void {
    if (this.clock() - this.startedAt > this.limits.maxElapsedMs) {
      throw new AcquisitionFailure("TIME_BUDGET_EXCEEDED", "Acquisition time budget exhausted.", "INCONCLUSIVE");
    }
  }

  remainingMs(): number {
    this.checkTime();
    return Math.max(1, this.limits.maxElapsedMs - (this.clock() - this.startedAt));
  }

  snapshot(): Readonly<{ requests: number; redirects: number; bytes: number }> {
    return { requests: this.requests, redirects: this.redirects, bytes: this.bytes };
  }
}

export function mapTransportFailure(error: unknown): AcquisitionFailure {
  if (error instanceof AcquisitionFailure) return error;
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  const timeoutCodes = new Set(["ETIMEDOUT", "UND_ERR_CONNECT_TIMEOUT", "ABORT_ERR"]);
  const failureCode: AcquisitionFailureCode = timeoutCodes.has(code)
    ? "TIME_BUDGET_EXCEEDED"
    : code === "ENOTFOUND" || code === "EAI_AGAIN"
      ? "DNS_FAILED"
      : "CAPTURE_FAILED";
  return new AcquisitionFailure(
    failureCode,
    failureCode === "DNS_FAILED"
      ? "Target resolution failed."
      : failureCode === "TIME_BUDGET_EXCEEDED"
        ? "Acquisition time budget exhausted."
        : "Live capture failed without producing a claim.",
    "INCONCLUSIVE",
    error,
  );
}
