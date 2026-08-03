import type { DomainObservation } from "../kernel";

export interface HttpObservationInput {
  readonly initialUrl: string;
  readonly finalUrl?: string;
  readonly status?: number;
  readonly headers: Readonly<Record<string, string | readonly string[] | undefined>>;
  readonly html?: string;
  readonly bodyAvailable: boolean;
  readonly observationComplete: boolean;
  readonly truncated?: boolean;
  readonly observedAt: string;
  readonly expiresAt?: string;
  readonly requestOrigin?: string;
}

export interface AnalyzerResult {
  readonly observations: readonly DomainObservation[];
  readonly bounded: true;
  readonly inputBytes: number;
}

export const ANALYZER_LIMITS = Object.freeze({
  maxHeaderBytes: 64 * 1024,
  maxHtmlBytes: 512 * 1024,
  maxUrlCharacters: 2048,
});
