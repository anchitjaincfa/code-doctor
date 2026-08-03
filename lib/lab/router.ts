import {
  MODEL_PROFILES,
  ROUTING_POLICY_VERSION,
  TASK_CLASSES,
} from "./catalog";
import type {
  CandidateAudit,
  Capability,
  CapabilityProfile,
  ModelProfile,
  RouteDecision,
  RouteRequest,
  TaskClass,
} from "./types";

const CAPABILITIES: readonly Capability[] = [
  "codeReasoning",
  "securityReasoning",
  "longContext",
  "toolUse",
  "structuredOutput",
];

function estimateCostCents(
  model: ModelProfile,
  inputTokens: number,
  outputTokens: number,
): number {
  const dollars =
    (inputTokens / 1_000_000) * model.inputCostPerMillion +
    (outputTokens / 1_000_000) * model.outputCostPerMillion;
  return Math.round(dollars * 10000) / 100;
}

function floorReasons(
  actual: CapabilityProfile,
  minimum: CapabilityProfile,
): string[] {
  return CAPABILITIES.filter((capability) => actual[capability] < minimum[capability]).map(
    (capability) =>
      capability + " " + actual[capability] + " is below floor " + minimum[capability],
  );
}

export function routeTask(
  request: RouteRequest,
  models: readonly ModelProfile[] = MODEL_PROFILES,
  tasks: readonly TaskClass[] = TASK_CLASSES,
): RouteDecision {
  const task = tasks.find((candidate) => candidate.id === request.taskClassId);
  if (!task) {
    throw new Error("Unknown task class: " + request.taskClassId);
  }
  if (
    !Number.isSafeInteger(request.estimatedInputTokens) ||
    !Number.isSafeInteger(request.estimatedOutputTokens) ||
    request.estimatedInputTokens < 0 ||
    request.estimatedOutputTokens < 0 ||
    !Number.isFinite(request.maximumCostCents) ||
    request.maximumCostCents < 0
  ) {
    throw new Error("Routing inputs must be finite, non-negative values.");
  }

  const candidates: CandidateAudit[] = models
    .map((model) => {
      const reasons = floorReasons(model.capabilities, task.minimum);
      return {
        modelId: model.id,
        clearsFloor: reasons.length === 0,
        estimatedCostCents: estimateCostCents(
          model,
          request.estimatedInputTokens,
          request.estimatedOutputTokens,
        ),
        reasons,
      };
    })
    .sort(
      (a, b) =>
        a.estimatedCostCents - b.estimatedCostCents ||
        a.modelId.localeCompare(b.modelId),
    );

  const eligible = candidates.filter((candidate) => candidate.clearsFloor);
  const cheapest = eligible[0];

  if (!cheapest) {
    return {
      status: "deferred",
      policyVersion: ROUTING_POLICY_VERSION,
      taskClass: task,
      estimatedCostCents: 0,
      rationale: "Deferred: no evaluated model clears the declared capability floor.",
      candidates,
    };
  }

  if (cheapest.estimatedCostCents > request.maximumCostCents) {
    return {
      status: "deferred",
      policyVersion: ROUTING_POLICY_VERSION,
      taskClass: task,
      estimatedCostCents: cheapest.estimatedCostCents,
      rationale:
        "Deferred: the least-cost capable route exceeds the budget. The policy will not downgrade below the floor.",
      candidates,
    };
  }

  const selected = models.find((model) => model.id === cheapest.modelId);
  if (!selected) {
    throw new Error("Selected model profile is missing.");
  }

  return {
    status: "selected",
    policyVersion: ROUTING_POLICY_VERSION,
    taskClass: task,
    selected,
    estimatedCostCents: cheapest.estimatedCostCents,
    rationale:
      "Selected " +
      selected.label +
      ": least-cost evaluated profile that clears every capability floor.",
    candidates,
  };
}
