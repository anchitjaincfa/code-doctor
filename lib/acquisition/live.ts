import { resolve4, resolve6 } from "node:dns/promises";
import http, { type IncomingHttpHeaders, type RequestOptions } from "node:http";
import https from "node:https";
import { Buffer } from "node:buffer";
import { BudgetLedger, DEFAULT_ACQUISITION_BUDGETS, mapTransportFailure, type AcquisitionBudgets } from "./budgets";
import {
  authorizeCommittedTarget,
  normalizeTarget,
  selectPinnedAddress,
  type CommittedTarget,
  type ResolvedAddress,
} from "./policy";
import { normalizeHeaders } from "./passive";
import { AcquisitionFailure, type CapturedResponse } from "./types";

export const SCANNER_USER_AGENT = "CodeDoctor-PassiveCapture/0.1 (+https://code-doctor.app/methodology)";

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

async function resolveWithinBudget(
  hostname: string,
  resolver: (hostname: string) => Promise<readonly ResolvedAddress[]>,
  ledger: BudgetLedger,
): Promise<readonly ResolvedAddress[]> {
  ledger.checkTime();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      resolver(hostname),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new AcquisitionFailure("TIME_BUDGET_EXCEEDED", "DNS resolution exceeded the acquisition budget.", "INCONCLUSIVE")),
          ledger.remainingMs(),
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function headersFromNode(headers: IncomingHttpHeaders): Record<string, string | readonly string[]> {
  return Object.fromEntries(
    Object.entries(headers).flatMap(([name, value]) =>
      value === undefined ? [] : [[name, Array.isArray(value) ? value : String(value)]],
    ),
  );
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

function createPinnedLookup(pinned: ResolvedAddress): NonNullable<RequestOptions["lookup"]> {
  return ((
    _hostname: string,
    options: { readonly all?: boolean } | undefined,
    callback: PinnedLookupCallback,
  ) => {
    if (options?.all) {
      callback(null, [{ address: pinned.address, family: pinned.family }]);
      return;
    }
    callback(null, pinned.address, pinned.family);
  }) as NonNullable<RequestOptions["lookup"]>;
}

function requestPinned(
  url: URL,
  pinned: ResolvedAddress,
  ledger: BudgetLedger,
): Promise<OneResponse> {
  ledger.beginRequest();
  const timeoutMs = ledger.remainingMs();
  const requestModule = url.protocol === "https:" ? https : http;

  return new Promise((resolve, reject) => {
    const requestOptions: RequestOptions & { autoSelectFamily: boolean } = {
        method: "GET",
        headers: {
          "user-agent": SCANNER_USER_AGENT,
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
          "accept-encoding": "identity",
          connection: "close",
        },
        lookup: createPinnedLookup(pinned),
        autoSelectFamily: false,
        agent: false,
      };
    const request = requestModule.request(
      url,
      requestOptions,
      (response) => {
        const contentEncoding = response.headers["content-encoding"];
        if (contentEncoding && contentEncoding !== "identity") {
          const failure = new AcquisitionFailure("RESPONSE_INVALID", "Compressed live responses are refused.", "INCONCLUSIVE");
          response.destroy(failure);
          request.destroy(failure);
          reject(failure);
          return;
        }

        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer | string) => {
          try {
            const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            ledger.addBytes(bytes.length);
            chunks.push(bytes);
          } catch (error) {
            const failure = error instanceof Error ? error : new Error("Response budget failed.");
            response.destroy(failure);
            request.destroy(failure);
            reject(failure);
          }
        });
        response.on("end", () => {
          try {
            ledger.checkTime();
            resolve({
              status: response.statusCode ?? 0,
              headers: normalizeHeaders(headersFromNode(response.headers)),
              body: Buffer.concat(chunks).toString("utf8"),
            });
          } catch (error) {
            reject(
              error instanceof AcquisitionFailure
                ? new AcquisitionFailure("RESPONSE_INVALID", error.message, "INCONCLUSIVE", error)
                : error,
            );
          }
        });
        response.on("error", reject);
      },
    );

    request.setTimeout(timeoutMs, () => {
      request.destroy(new AcquisitionFailure("TIME_BUDGET_EXCEEDED", "Acquisition time budget exhausted.", "INCONCLUSIVE"));
    });
    request.on("error", reject);
    request.end();
  });
}

export const liveTransportInternals = Object.freeze({ createPinnedLookup, requestPinned });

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
        throw new AcquisitionFailure("RESPONSE_INVALID", "Upstream returned no valid HTTP status.", "INCONCLUSIVE");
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
