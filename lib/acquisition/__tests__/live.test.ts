import { createServer, type RequestListener, type Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { BudgetLedger, liveTransportInternals } from "@/lib/acquisition";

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

describe("pinned live transport", () => {
  it("honors scalar and all=true lookup callback contracts", () => {
    const lookup = liveTransportInternals.createPinnedLookup({ address: "203.0.113.9", family: 4 }) as unknown as Lookup;
    lookup("ignored.example", { all: true }, (_error, address) => {
      expect(address).toEqual([{ address: "203.0.113.9", family: 4 }]);
    });
    lookup("ignored.example", {}, (_error, address, family) => {
      expect(address).toBe("203.0.113.9");
      expect(family).toBe(4);
    });
  });

  it("destroys compressed responses without draining or accounting an unbounded body", async () => {
    const port = await listen((_request, response) => {
      response.setHeader("content-encoding", "gzip");
      response.writeHead(200);
      response.end("x".repeat(256_000));
    });
    const ledger = new BudgetLedger({ maxRequests: 1, maxRedirects: 0, maxBytes: 32, maxElapsedMs: 1_000 });
    await expect(
      liveTransportInternals.requestPinned(
        new URL(`http://range.example:${port}/`),
        { address: "127.0.0.1", family: 4 },
        ledger,
      ),
    ).rejects.toMatchObject({ code: "RESPONSE_INVALID" });
    expect(ledger.snapshot().bytes).toBe(0);
  });

  it("destroys a response as soon as the cumulative byte budget is exceeded", async () => {
    const port = await listen((_request, response) => {
      response.writeHead(200, { "content-type": "text/plain" });
      response.end("12345");
    });
    const ledger = new BudgetLedger({ maxRequests: 1, maxRedirects: 0, maxBytes: 4, maxElapsedMs: 1_000 });
    await expect(
      liveTransportInternals.requestPinned(
        new URL(`http://range.example:${port}/`),
        { address: "127.0.0.1", family: 4 },
        ledger,
      ),
    ).rejects.toMatchObject({ code: "BYTE_LIMIT_EXCEEDED" });
    expect(ledger.snapshot().bytes).toBe(0);
  });

  it("fails a stalled response within the absolute acquisition budget", async () => {
    const port = await listen(() => undefined);
    const ledger = new BudgetLedger({ maxRequests: 1, maxRedirects: 0, maxBytes: 4, maxElapsedMs: 50 });
    await expect(
      liveTransportInternals.requestPinned(
        new URL(`http://range.example:${port}/`),
        { address: "127.0.0.1", family: 4 },
        ledger,
      ),
    ).rejects.toMatchObject({ code: "TIME_BUDGET_EXCEEDED" });
  });
});
