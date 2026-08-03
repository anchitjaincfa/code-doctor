import {
  MODEL_PROFILES,
  ROUTING_POLICY_VERSION,
  TASK_CLASSES,
} from "./catalog";
import {
  CAPABILITIES,
  type CandidateAudit,
  type CapabilityProfile,
  type ModelProfile,
  type RouteDecision,
  type RouteRequest,
  type TaskClass,
} from "./types";

function exactCostCents(
  model: ModelProfile,
  inputTokens: number,
  outputTokens: number,
): number {
  const dollars =
    (inputTokens / 1_000_000) * model.inputCostPerMillion +
    (outputTokens / 1_000_000) * model.outputCostPerMillion;
  return dollars * 100;
}

function floorReasons(
  actual: CapabilityProfile,
  minimum: CapabilityProfile,
): readonly string[] {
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
    throw new Error(
      "Token estimates must be non-negative safe integers and budget must be finite and non-negative.",
    );
  }

  const candidates: CandidateAudit[] = models
    .map((model) => {
      const reasons = floorReasons(model.capabilities, task.minimum);
      return {
        modelId: model.id,
        label: model.label,
        lane: model.lane,
        evaluationVersion: model.evaluationVersion,
        clearsFloor: reasons.length === 0,
        exactCostCents: exactCostCents(
          model,
          request.estimatedInputTokens,
          request.estimatedOutputTokens,
        ),
        reasons,
      };
    })
    .sort(
      (a, b) =>
        a.exactCostCents - b.exactCostCents ||
        a.modelId.localeCompare(b.modelId),
    );

  const cheapest = candidates.find((candidate) => candidate.clearsFloor);

  if (!cheapest) {
    return {
      status: "deferred",
      reason: "no-capable-model",
      policyVersion: ROUTING_POLICY_VERSION,
      taskClass: task,
      exactCostCents: null,
      rationale: "Deferred: no evaluated model clears the declared capability floor.",
      candidates,
    };
  }

  if (cheapest.exactCostCents > request.maximumCostCents) {
    return {
      status: "deferred",
      reason: "budget-exceeded",
      policyVersion: ROUTING_POLICY_VERSION,
      taskClass: task,
      exactCostCents: cheapest.exactCostCents,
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
    exactCostCents: cheapest.exactCostCents,
    rationale:
      "Selected " +
      selected.label +
      ": least-cost evaluated profile that clears every capability floor.",
    candidates,
  };
}
