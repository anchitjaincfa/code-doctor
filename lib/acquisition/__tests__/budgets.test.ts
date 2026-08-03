import { describe, expect, it } from "vitest";
import { BudgetLedger, mapTransportFailure } from "@/lib/acquisition";

const limits = { maxRequests: 1, maxRedirects: 1, maxBytes: 4, maxElapsedMs: 10 };

describe("acquisition budgets", () => {
  it("maps each exhausted counter to its named inconclusive failure", () => {
    const requests = new BudgetLedger(limits, () => 0);
    requests.beginRequest();
    expect(() => requests.beginRequest()).toThrowError(expect.objectContaining({
      code: "REQUEST_LIMIT_EXCEEDED",
      disposition: "INCONCLUSIVE",
    }));

    const redirects = new BudgetLedger(limits, () => 0);
    redirects.followRedirect();
    expect(() => redirects.followRedirect()).toThrowError(expect.objectContaining({
      code: "REDIRECT_LIMIT_EXCEEDED",
    }));

    const bytes = new BudgetLedger(limits, () => 0);
    bytes.addBytes(4);
    expect(() => bytes.addBytes(1)).toThrowError(expect.objectContaining({ code: "BYTE_LIMIT_EXCEEDED" }));
  });

  it("uses one elapsed-time budget across the whole acquisition", () => {
    let now = 100;
    const ledger = new BudgetLedger(limits, () => now);
    now = 111;
    expect(() => ledger.checkTime()).toThrowError(expect.objectContaining({ code: "TIME_BUDGET_EXCEEDED" }));
  });

  it("maps DNS, timeout, and opaque transport failures without a clean result", () => {
    expect(mapTransportFailure({ code: "ENOTFOUND" }).code).toBe("DNS_FAILED");
    expect(mapTransportFailure({ code: "ETIMEDOUT" }).code).toBe("TIME_BUDGET_EXCEEDED");
    expect(mapTransportFailure(new Error("socket closed")).code).toBe("CAPTURE_FAILED");
    expect(mapTransportFailure(new Error("socket closed")).disposition).toBe("INCONCLUSIVE");
  });
});
