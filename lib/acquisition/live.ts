import { Buffer } from "node:buffer";
import { resolve4, resolve6 } from "node:dns/promises";
import http, {
  type ClientRequest,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type RequestOptions,
} from "node:http";
import https from "node:https";
import { BudgetLedger, DEFAULT_ACQUISITION_BUDGETS, mapTransportFailure, type AcquisitionBudgets } from "./budgets";
import {
  authorizeCommittedTarget,
  normalizeTarget,
  selectPinnedAddress,
  type CommittedTarget,
  type ResolvedAddress,
} from "./policy";
import { MAX_HEADER_COUNT, normalizeHeaders } from "./passive";
import { AcquisitionFailure, type CapturedResponse } from "./types";

export const SCANNER_USER_AGENT = "CodeDoctor-PassiveCapture/0.1 (+https://code-doctor.app/methodology)";
export const MAX_LIVE_HEADER_BYTES = 32_768;
const MAX_TIMER_DELAY_MS = 2_147_483_647;

export interface LiveCaptureDependencies {
  readonly resolve?: (hostname: string) => Promise<readonly ResolvedAddress[]>;
  readonly allowlist?: readonly CommittedTarget[];
  readonly budgets?: AcquisitionBudgets;
  readonly clock?: () => number;
  readonly now?: () => Date;
}

async function defaultResolve(hostname: string): Promise<readonly ResolvedAddress[]> {
  const [v4, v6] = await Promise.allSettled([resolve4(hostname), resolve6(hostname)]);
  const addresses: ResolvedAddress[] = [];
  if (v4.status === "fulfilled") addresses.push(...v4.value.map((address) => ({ address, family: 4 as const })));
  if (v6.status === "fulfilled") addresses.push(...v6.value.map((address) => ({ address, family: 6 as const })));
  return addresses;
}

function clampTimerMs(value: number): number {
  if (value === Number.POSITIVE_INFINITY) return MAX_TIMER_DELAY_MS;
  if (!Number.isFinite(value) || value <= 1) return 1;
  return Math.min(MAX_TIMER_DELAY_MS, Math.ceil(value));
}

async function resolveWithinBudget(
  hostname: string,
  resolver: (hostname: string) => Promise<readonly ResolvedAddress[]>,
  ledger: BudgetLedger,
): Promise<readonly ResolvedAddress[]> {
  ledger.checkTime();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const addresses = await Promise.race([
      resolver(hostname),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new AcquisitionFailure("TIME_BUDGET_EXCEEDED", "DNS resolution exceeded the acquisition budget.", "INCONCLUSIVE")),
          clampTimerMs(ledger.remainingMs()),
        );
      }),
    ]);
    ledger.checkTime();
    return addresses;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function headersFromNode(headers: IncomingHttpHeaders): Record<string, string | readonly string[]> {
  const output: Record<string, string | readonly string[]> = Object.create(null);
  for (const [name, value] of Object.entries(headers)) {
    if (value !== undefined) output[name] = Array.isArray(value) ? value : String(value);
  }
  return output;
}

function responseInvalid(message: string, cause?: unknown): AcquisitionFailure {
  return new AcquisitionFailure("RESPONSE_INVALID", message, "INCONCLUSIVE", cause);
}

function measureRawHeaderBytes(rawHeaders: readonly string[]): number {
  if (rawHeaders.length % 2 !== 0 || rawHeaders.length / 2 > MAX_HEADER_COUNT) {
    throw responseInvalid("Live response contains an invalid number of header fields.");
  }
  let bytes = 2;
  for (let index = 0; index < rawHeaders.length; index += 2) {
    bytes += Buffer.byteLength(rawHeaders[index], "utf8");
    bytes += 2;
    bytes += Buffer.byteLength(rawHeaders[index + 1], "utf8");
    bytes += 2;
    if (bytes > MAX_LIVE_HEADER_BYTES) {
      throw responseInvalid("Live response headers exceed the header byte budget.");
    }
  }
  return bytes;
}

function normalizeLiveHeaders(headers: IncomingHttpHeaders): Readonly<Record<string, readonly string[]>> {
  try {
    return normalizeHeaders(headersFromNode(headers));
  } catch (error) {
    if (error instanceof AcquisitionFailure) {
      throw responseInvalid("Live response headers are malformed or exceed their field budget.", error);
    }
    throw error;
  }
}

function headerTokens(
  headers: Readonly<Record<string, readonly string[]>>,
  name: string,
): readonly string[] {
  return (headers[name] ?? []).flatMap((value) => value.split(",").map((token) => token.trim().toLowerCase()));
}

function validateResponseFraming(headers: Readonly<Record<string, readonly string[]>>): void {
  const contentEncodings = headerTokens(headers, "content-encoding");
  if (
    contentEncodings.some((token) => token.length === 0) ||
    (contentEncodings.length > 0 && !(contentEncodings.length === 1 && contentEncodings[0] === "identity"))
  ) {
    throw responseInvalid("Encoded live responses are refused.");
  }

  const transferEncodings = headerTokens(headers, "transfer-encoding");
  if (
    transferEncodings.some((token) => token.length === 0) ||
    (transferEncodings.length > 0 && !(transferEncodings.length === 1 && transferEncodings[0] === "chunked"))
  ) {
    throw responseInvalid("Unsupported transfer encodings are refused.");
  }
  if (transferEncodings.length > 0 && (headers["content-length"]?.length ?? 0) > 0) {
    throw responseInvalid("Ambiguous response framing is refused.");
  }
}

interface OneResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, readonly string[]>>;
  readonly body: string;
}

type PinnedLookupCallback = (
  error: NodeJS.ErrnoException | null,
  address: string | readonly { address: string; family: number }[],
  family?: number,
) => void;

function createPinnedLookup(
  expectedHostname: string,
  pinned: ResolvedAddress,
): NonNullable<RequestOptions["lookup"]> {
  return ((
    hostname: string,
    options: { readonly all?: boolean } | number | undefined,
    callback: PinnedLookupCallback,
  ) => {
    const all = typeof options === "object" && options?.all === true;
    if (hostname !== expectedHostname) {
      const failure = responseInvalid("Transport attempted to resolve an unexpected hostname.");
      callback(failure, all ? [] : "", all ? undefined : pinned.family);
      return;
    }

    // Node may request all=true for family auto-selection. Returning the one
    // reviewed address in both callback forms leaves no fallback address.
    if (all) {
      callback(null, [{ address: pinned.address, family: pinned.family }]);
      return;
    }
    callback(null, pinned.address, pinned.family);
  }) as NonNullable<RequestOptions["lookup"]>;
}

function normalizeRequestError(error: unknown): Error {
  if (error instanceof AcquisitionFailure) return error;
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code.startsWith("HPE_")) {
    return responseInvalid("The HTTP response framing or headers are invalid.", error);
  }
  return error instanceof Error ? error : new Error("Live request failed.");
}

function requestPinned(
  url: URL,
  pinned: ResolvedAddress,
  ledger: BudgetLedger,
): Promise<OneResponse> {
  ledger.beginRequest();
  const timeoutMs = clampTimerMs(ledger.remainingMs());
  const requestModule = url.protocol === "https:" ? https : http;

  return new Promise((resolve, reject) => {
    let request: ClientRequest | undefined;
    let responseRef: IncomingMessage | undefined;
    let absoluteTimer: ReturnType<typeof setTimeout> | undefined;
    let settled = false;

    const clearTimers = (): void => {
      if (absoluteTimer) clearTimeout(absoluteTimer);
      request?.setTimeout(0);
    };
    const fail = (error: unknown): void => {
      if (settled) return;
      settled = true;
      clearTimers();
      const failure = normalizeRequestError(error);
      responseRef?.destroy(failure);
      request?.destroy(failure);
      reject(failure);
    };
    const succeed = (response: OneResponse): void => {
      if (settled) return;
      settled = true;
      clearTimers();
      resolve(response);
    };

    const requestOptions: RequestOptions = {
      method: "GET",
      headers: {
        "user-agent": SCANNER_USER_AGENT,
        accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
        "accept-encoding": "identity",
        connection: "close",
      },
      lookup: createPinnedLookup(url.hostname, pinned),
      maxHeaderSize: MAX_LIVE_HEADER_BYTES,
      agent: false,
    };

    request = requestModule.request(
      url,
      requestOptions,
      (response) => {
        responseRef = response;
        let normalizedHeaders: Readonly<Record<string, readonly string[]>>;
        try {
          measureRawHeaderBytes(response.rawHeaders);
          normalizedHeaders = normalizeLiveHeaders(response.headers);
          validateResponseFraming(normalizedHeaders);
        } catch (error) {
          fail(error);
          return;
        }

        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer | string) => {
          if (settled) return;
          try {
            const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            ledger.addBytes(bytes.length);
            chunks.push(bytes);
          } catch (error) {
            fail(error);
          }
        });
        response.on("end", () => {
          if (settled) return;
          try {
            measureRawHeaderBytes([...response.rawHeaders, ...response.rawTrailers]);
            ledger.checkTime();
            succeed({
              status: response.statusCode ?? 0,
              headers: normalizedHeaders,
              body: Buffer.concat(chunks).toString("utf8"),
            });
          } catch (error) {
            // Named budget failures must survive finalization unchanged.
            fail(error);
          }
        });
        response.on("aborted", () => fail(responseInvalid("Live response ended before completion.")));
        response.on("error", fail);
      },
    );

    const deadlineFailure = (): AcquisitionFailure =>
      new AcquisitionFailure("TIME_BUDGET_EXCEEDED", "Acquisition time budget exhausted.", "INCONCLUSIVE");
    absoluteTimer = setTimeout(() => fail(deadlineFailure()), timeoutMs);
    request.setTimeout(timeoutMs, () => fail(deadlineFailure()));
    request.on("error", fail);
    request.end();
  });
}

export const liveTransportInternals = Object.freeze({
  clampTimerMs,
  createPinnedLookup,
  measureRawHeaderBytes,
  requestPinned,
});

export async function captureAllowlistedResponse(
  rawUrl: string,
  dependencies: LiveCaptureDependencies = {},
): Promise<CapturedResponse> {
  const ledger = new BudgetLedger(dependencies.budgets ?? DEFAULT_ACQUISITION_BUDGETS, dependencies.clock);
  const resolver = dependencies.resolve ?? defaultResolve;
  const redirects: string[] = [];
  const observedAt = (dependencies.now?.() ?? new Date()).toISOString();
  const requested = normalizeTarget(rawUrl);
  let current = requested;

  try {
    while (true) {
      authorizeCommittedTarget(current, dependencies.allowlist);
      const pinned = selectPinnedAddress(await resolveWithinBudget(current.hostname, resolver, ledger));
      const response = await requestPinned(current.url, pinned, ledger);
      if (response.status < 100 || response.status > 599) {
        throw responseInvalid("Upstream returned no valid HTTP status.");
      }

      const location = response.headers.location?.[0];
      if (response.status >= 300 && response.status <= 399 && location) {
        ledger.followRedirect();
        const next = normalizeTarget(new URL(location, current.url).toString());
        authorizeCommittedTarget(next, dependencies.allowlist);
        redirects.push(next.url.toString());
        current = next;
        continue;
      }

      return {
        provenance: "allowlisted-live",
        requestedUrl: requested.url.toString(),
        finalUrl: current.url.toString(),
        status: response.status,
        headers: response.headers,
        body: response.body,
        observedAt,
        redirects,
        bytesRead: ledger.snapshot().bytes,
      };
    }
  } catch (error) {
    throw mapTransportFailure(error);
  }
}
