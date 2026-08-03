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
}

async function defaultResolve(hostname: string): Promise<readonly ResolvedAddress[]> {
  const [v4, v6] = await Promise.allSettled([resolve4(hostname), resolve6(hostname)]);
  const addresses: ResolvedAddress[] = [];
  if (v4.status === "fulfilled") addresses.push(...v4.value.map((address) => ({ address, family: 4 as const })));
  if (v6.status === "fulfilled") addresses.push(...v6.value.map((address) => ({ address, family: 6 as const })));
  return addresses;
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

function requestPinned(
  url: URL,
  pinned: ResolvedAddress,
  ledger: BudgetLedger,
): Promise<OneResponse> {
  ledger.beginRequest();
  const requestModule = url.protocol === "https:" ? https : http;
  const lookup: NonNullable<RequestOptions["lookup"]> = ((
    _hostname: string,
    _options: unknown,
    callback: (error: NodeJS.ErrnoException | null, address: string, family: number) => void,
  ) => {
    callback(null, pinned.address, pinned.family);
  }) as NonNullable<RequestOptions["lookup"]>;

  return new Promise((resolve, reject) => {
    const request = requestModule.request(
      url,
      {
        method: "GET",
        headers: {
          "user-agent": SCANNER_USER_AGENT,
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
          "accept-encoding": "identity",
          connection: "close",
        },
        lookup,
        agent: false,
      },
      (response) => {
        const contentEncoding = response.headers["content-encoding"];
        if (contentEncoding && contentEncoding !== "identity") {
          response.resume();
          reject(new AcquisitionFailure("RESPONSE_INVALID", "Compressed live responses are refused.", "INCONCLUSIVE"));
          return;
        }

        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer | string) => {
          try {
            const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            ledger.addBytes(bytes.length);
            chunks.push(bytes);
          } catch (error) {
            response.destroy(error as Error);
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
            reject(error);
          }
        });
        response.on("error", reject);
      },
    );

    request.setTimeout(ledger.remainingMs(), () => {
      request.destroy(new AcquisitionFailure("TIME_BUDGET_EXCEEDED", "Acquisition time budget exhausted.", "INCONCLUSIVE"));
    });
    request.on("error", reject);
    request.end();
  });
}

export async function captureAllowlistedResponse(
  rawUrl: string,
  dependencies: LiveCaptureDependencies = {},
): Promise<CapturedResponse> {
  const ledger = new BudgetLedger(dependencies.budgets ?? DEFAULT_ACQUISITION_BUDGETS, dependencies.clock);
  const resolver = dependencies.resolve ?? defaultResolve;
  const redirects: string[] = [];
  const requested = normalizeTarget(rawUrl);
  let current = requested;

  try {
    while (true) {
      authorizeCommittedTarget(current, dependencies.allowlist);
      const pinned = selectPinnedAddress(await resolver(current.hostname));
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
        observedAt: new Date(dependencies.clock?.() ?? Date.now()).toISOString(),
        redirects,
        bytesRead: ledger.snapshot().bytes,
      };
    }
  } catch (error) {
    throw mapTransportFailure(error);
  }
}
