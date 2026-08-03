import { createServer, type RequestListener, type Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import {
  BudgetLedger,
  captureAllowlistedResponse,
  liveTransportInternals,
  MAX_LIVE_HEADER_BYTES,
} from "@/lib/acquisition";

let server: Server | undefined;

afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server?.close(() => resolve()));
  server = undefined;
});

async function listen(handler: RequestListener): Promise<number> {
  server = createServer(handler);
  await new Promise<void>((resolve) => server?.listen(0, "127.0.0.1", () => resolve()));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Test server did not bind.");
  return address.port;
}

type Lookup = (
  hostname: string,
  options: { all?: boolean },
  callback: (error: Error | null, address: unknown, family?: number) => void,
) => void;

function ledger(overrides: Partial<{
  maxRequests: number;
  maxRedirects: number;
  maxBytes: number;
  maxElapsedMs: number;
}> = {}): BudgetLedger {
  return new BudgetLedger({
    maxRequests: 1,
    maxRedirects: 0,
    maxBytes: 1_048_576,
    maxElapsedMs: 1_000,
    ...overrides,
  });
}

describe("pinned live transport", () => {
  it("honors scalar and all=true lookup contracts using only the pinned address", () => {
    const lookup = liveTransportInternals.createPinnedLookup(
      "range.example",
      { address: "203.0.113.9", family: 4 },
    ) as unknown as Lookup;
    lookup("range.example", { all: true }, (_error, address) => {
      expect(address).toEqual([{ address: "203.0.113.9", family: 4 }]);
    });
    lookup("range.example", {}, (_error, address, family) => {
      expect(address).toBe("203.0.113.9");
      expect(family).toBe(4);
    });
  });

  it("rejects a lookup request for any hostname other than the audited target", () => {
    const lookup = liveTransportInternals.createPinnedLookup(
      "range.example",
      { address: "203.0.113.9", family: 4 },
    ) as unknown as Lookup;
    lookup("redirected.example", {}, (error) => {
      expect(error).toMatchObject({ code: "RESPONSE_INVALID", disposition: "INCONCLUSIVE" });
    });
  });

  it("normalizes live headers into an immutable null-prototype record", async () => {
    const port = await listen((_request, response) => {
      response.writeHead(200, { "X-Test": " one ", "content-type": "text/plain" });
      response.end("ok");
    });
    const result = await liveTransportInternals.requestPinned(
      new URL(`http://range.example:${port}/`),
      { address: "127.0.0.1", family: 4 },
      ledger(),
    );
    expect(Object.getPrototypeOf(result.headers)).toBeNull();
    expect(Object.isFrozen(result.headers)).toBe(true);
    expect(result.headers["x-test"]).toEqual(["one"]);
    expect(Object.isFrozen(result.headers["x-test"])).toBe(true);
  });

  it("accounts raw header bytes and rejects an oversized header block", () => {
    expect(liveTransportInternals.measureRawHeaderBytes(["x-test", "ok"])).toBeGreaterThan(0);
    expect(() =>
      liveTransportInternals.measureRawHeaderBytes(["x-large", "x".repeat(MAX_LIVE_HEADER_BYTES)]),
    ).toThrowError(expect.objectContaining({ code: "RESPONSE_INVALID" }));
  });

  it("destroys encoded responses without draining or accounting an unbounded body", async () => {
    const port = await listen((_request, response) => {
      response.setHeader("content-encoding", "gzip");
      response.writeHead(200);
      response.end("x".repeat(256_000));
    });
    const byteLedger = ledger({ maxBytes: 32 });
    await expect(
      liveTransportInternals.requestPinned(
        new URL(`http://range.example:${port}/`),
        { address: "127.0.0.1", family: 4 },
        byteLedger,
      ),
    ).rejects.toMatchObject({ code: "RESPONSE_INVALID" });
    expect(byteLedger.snapshot().bytes).toBe(0);
  });

  it("rejects unsupported transfer encodings before reading the body", async () => {
    const port = await listen((_request, response) => {
      response.writeHead(200, { "transfer-encoding": "gzip" });
      response.end("body");
    });
    const byteLedger = ledger();
    await expect(
      liveTransportInternals.requestPinned(
        new URL(`http://range.example:${port}/`),
        { address: "127.0.0.1", family: 4 },
        byteLedger,
      ),
    ).rejects.toMatchObject({ code: "RESPONSE_INVALID" });
    expect(byteLedger.snapshot().bytes).toBe(0);
  });

  it("destroys a response as soon as the cumulative body budget is exceeded", async () => {
    const port = await listen((_request, response) => {
      response.writeHead(200, { "content-type": "text/plain" });
      response.end("12345");
    });
    const byteLedger = ledger({ maxBytes: 4 });
    await expect(
      liveTransportInternals.requestPinned(
        new URL(`http://range.example:${port}/`),
        { address: "127.0.0.1", family: 4 },
        byteLedger,
      ),
    ).rejects.toMatchObject({ code: "BYTE_LIMIT_EXCEEDED" });
    expect(byteLedger.snapshot().bytes).toBe(0);
  });

  it("returns redirects without automatically following an unaudited location", async () => {
    const port = await listen((_request, response) => {
      response.writeHead(302, { location: "https://redirected.example/path" });
      response.end();
    });
    const result = await liveTransportInternals.requestPinned(
      new URL(`http://range.example:${port}/`),
      { address: "127.0.0.1", family: 4 },
      ledger(),
    );
    expect(result.status).toBe(302);
    expect(result.headers.location).toEqual(["https://redirected.example/path"]);
  });

  it("does not fall back from HTTPS to plaintext on the pinned socket", async () => {
    const port = await listen((_request, response) => response.end("plaintext"));
    await expect(
      liveTransportInternals.requestPinned(
        new URL(`https://range.example:${port}/`),
        { address: "127.0.0.1", family: 4 },
        ledger(),
      ),
    ).rejects.toBeInstanceOf(Error);
  });

  it("refuses a non-public resolver answer before opening a request", async () => {
    await expect(
      captureAllowlistedResponse("https://code-doctor-range.vercel.app/", {
        resolve: async () => [{ address: "127.0.0.1", family: 4 }],
      }),
    ).rejects.toMatchObject({ code: "ADDRESS_NOT_PUBLIC", disposition: "REFUSED" });
  });

  it("fails a stalled response within the absolute acquisition budget", async () => {
    const port = await listen(() => undefined);
    await expect(
      liveTransportInternals.requestPinned(
        new URL(`http://range.example:${port}/`),
        { address: "127.0.0.1", family: 4 },
        ledger({ maxBytes: 4, maxElapsedMs: 50 }),
      ),
    ).rejects.toMatchObject({ code: "TIME_BUDGET_EXCEEDED" });
  });

  it("enforces the absolute deadline even while response bytes keep arriving", async () => {
    const port = await listen((_request, response) => {
      response.writeHead(200, { "content-type": "text/plain" });
      const interval = setInterval(() => response.write("x"), 5);
      response.on("close", () => clearInterval(interval));
    });
    await expect(
      liveTransportInternals.requestPinned(
        new URL(`http://range.example:${port}/`),
        { address: "127.0.0.1", family: 4 },
        ledger({ maxBytes: 10_000, maxElapsedMs: 50 }),
      ),
    ).rejects.toMatchObject({ code: "TIME_BUDGET_EXCEEDED" });
  });

  it("preserves a named time failure raised during response finalization", async () => {
    let now = 0;
    const port = await listen((_request, response) => {
      now = 2_000;
      response.writeHead(200);
      response.end();
    });
    const finalizationLedger = new BudgetLedger(
      { maxRequests: 1, maxRedirects: 0, maxBytes: 1, maxElapsedMs: 1_000 },
      () => now,
    );
    await expect(
      liveTransportInternals.requestPinned(
        new URL(`http://range.example:${port}/`),
        { address: "127.0.0.1", family: 4 },
        finalizationLedger,
      ),
    ).rejects.toMatchObject({ code: "TIME_BUDGET_EXCEEDED" });
  });

  it("clamps timer delays to Node's supported range", () => {
    expect(liveTransportInternals.clampTimerMs(Number.NaN)).toBe(1);
    expect(liveTransportInternals.clampTimerMs(-10)).toBe(1);
    expect(liveTransportInternals.clampTimerMs(1.1)).toBe(2);
    expect(liveTransportInternals.clampTimerMs(Number.POSITIVE_INFINITY)).toBe(2_147_483_647);
  });
});
