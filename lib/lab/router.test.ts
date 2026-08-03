import { describe, expect, it } from "vitest";
import { routeTask } from "./router";

describe("routeTask", () => {
  it("selects the least-cost profile that clears every floor", () => {
    const decision = routeTask({
      taskClassId: "explain-finding",
      estimatedInputTokens: 20_000,
      estimatedOutputTokens: 2_000,
      maximumCostCents: 20,
    });

    expect(decision.status).toBe("selected");
    if (decision.status === "selected") {
      expect(decision.selected.id).toBe("core-reasoner");
      expect(
        decision.candidates.find((item) => item.modelId === "swift-small")?.clearsFloor,
      ).toBe(false);
    }
  });

  it("defers instead of lowering a capability floor under budget pressure", () => {
    const decision = routeTask({
      taskClassId: "draft-change-plan",
      estimatedInputTokens: 100_000,
      estimatedOutputTokens: 20_000,
      maximumCostCents: 1,
    });

    expect(decision.status).toBe("deferred");
    expect(decision.rationale).toContain("will not downgrade");
    expect(
      decision.candidates.find((item) => item.modelId === "swift-small")?.clearsFloor,
    ).toBe(false);
  });

  it("is deterministic for identical inputs", () => {
    const input = {
      taskClassId: "format-report",
      estimatedInputTokens: 8_000,
      estimatedOutputTokens: 1_000,
      maximumCostCents: 10,
    };

    expect(routeTask(input)).toEqual(routeTask(input));
  });

  it("rejects malformed budgets and token estimates", () => {
    expect(() =>
      routeTask({
        taskClassId: "format-report",
        estimatedInputTokens: -1,
        estimatedOutputTokens: 0,
        maximumCostCents: 1,
      }),
    ).toThrow("finite, non-negative");
  });
});
