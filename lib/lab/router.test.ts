import { describe, expect, it } from "vitest";
import { MODEL_PROFILES, TASK_CLASSES } from "./catalog";
import { routeTask } from "./router";
import { CAPABILITIES, type ModelProfile } from "./types";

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
      expect(decision.exactCostCents).toBeLessThanOrEqual(20);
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
    if (decision.status === "deferred") {
      expect(decision.reason).toBe("budget-exceeded");
    }
    expect(decision.rationale).toContain("will not downgrade");
  });

  it("selects when exact cost equals the budget", () => {
    const exact = routeTask({
      taskClassId: "format-report",
      estimatedInputTokens: 1_000_000,
      estimatedOutputTokens: 0,
      maximumCostCents: 25,
    });
    expect(exact.status).toBe("selected");
  });

  it("uses exact cost rather than an alphabetic sub-cent tie break", () => {
    const profiles: readonly ModelProfile[] = [
      {
        ...MODEL_PROFILES[0],
        id: "alpha-expensive",
        inputCostPerMillion: 0.25004,
      },
      {
        ...MODEL_PROFILES[0],
        id: "zeta-cheaper",
        inputCostPerMillion: 0.25001,
      },
    ];
    const decision = routeTask(
      {
        taskClassId: "format-report",
        estimatedInputTokens: 1_000,
        estimatedOutputTokens: 0,
        maximumCostCents: 1,
      },
      profiles,
    );
    expect(decision.status).toBe("selected");
    if (decision.status === "selected") {
      expect(decision.selected.id).toBe("zeta-cheaper");
    }
  });

  it("renders no-capable-model as a distinct deferral", () => {
    const decision = routeTask(
      {
        taskClassId: "draft-change-plan",
        estimatedInputTokens: 1,
        estimatedOutputTokens: 1,
        maximumCostCents: 100,
      },
      [MODEL_PROFILES[0]],
    );
    expect(decision.status).toBe("deferred");
    if (decision.status === "deferred") {
      expect(decision.reason).toBe("no-capable-model");
      expect(decision.exactCostCents).toBeNull();
    }
  });

  it("keeps the runtime capability list complete for every floor", () => {
    for (const task of TASK_CLASSES) {
      expect(Object.keys(task.minimum).sort()).toEqual([...CAPABILITIES].sort());
    }
  });

  it("orders candidates deterministically and leaves catalogs unchanged", () => {
    const before = JSON.stringify(MODEL_PROFILES);
    const input = {
      taskClassId: "format-report",
      estimatedInputTokens: 8_000,
      estimatedOutputTokens: 1_000,
      maximumCostCents: 10,
    };
    const one = routeTask(input);
    const two = routeTask(input);
    expect(one).toEqual(two);
    expect(one.candidates.map((item) => item.modelId)).toEqual([
      "swift-small",
      "core-reasoner",
      "deep-architect",
    ]);
    expect(JSON.stringify(MODEL_PROFILES)).toBe(before);
  });

  it("rejects unknown tasks and malformed budgets or token estimates", () => {
    expect(() =>
      routeTask({
        taskClassId: "missing",
        estimatedInputTokens: 0,
        estimatedOutputTokens: 0,
        maximumCostCents: 1,
      }),
    ).toThrow("Unknown task class");

    expect(() =>
      routeTask({
        taskClassId: "format-report",
        estimatedInputTokens: -1,
        estimatedOutputTokens: 0,
        maximumCostCents: 1,
      }),
    ).toThrow("safe integers");
  });
});

describe("catalog invariants", () => {
  it("keeps scores bounded and fixture costs finite", () => {
    for (const model of MODEL_PROFILES) {
      expect(Number.isFinite(model.inputCostPerMillion)).toBe(true);
      expect(Number.isFinite(model.outputCostPerMillion)).toBe(true);
      expect(model.inputCostPerMillion).toBeGreaterThanOrEqual(0);
      expect(model.outputCostPerMillion).toBeGreaterThanOrEqual(0);
      for (const capability of CAPABILITIES) {
        expect(model.capabilities[capability]).toBeGreaterThanOrEqual(1);
        expect(model.capabilities[capability]).toBeLessThanOrEqual(5);
      }
    }
  });
});
