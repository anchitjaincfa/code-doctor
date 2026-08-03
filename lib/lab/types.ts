export const CAPABILITIES = [
  "codeReasoning",
  "securityReasoning",
  "longContext",
  "toolUse",
  "structuredOutput",
] as const;

export type Capability = (typeof CAPABILITIES)[number];
export type CapabilityProfile = Record<Capability, number>;

export interface ModelProfile {
  id: string;
  label: string;
  lane: "economy" | "balanced" | "frontier";
  evaluationVersion: string;
  capabilities: CapabilityProfile;
  inputCostPerMillion: number;
  outputCostPerMillion: number;
}

export interface TaskClass {
  id: string;
  label: string;
  description: string;
  risk: "routine" | "important" | "critical";
  minimum: CapabilityProfile;
}

export interface RouteRequest {
  taskClassId: string;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  maximumCostCents: number;
}

export interface CandidateAudit {
  modelId: string;
  label: string;
  lane: ModelProfile["lane"];
  evaluationVersion: string;
  clearsFloor: boolean;
  exactCostCents: number;
  reasons: readonly string[];
}

interface DecisionBase {
  policyVersion: string;
  taskClass: TaskClass;
  candidates: readonly CandidateAudit[];
}

export type RouteDecision =
  | (DecisionBase & {
      status: "selected";
      selected: ModelProfile;
      exactCostCents: number;
      rationale: string;
    })
  | (DecisionBase & {
      status: "deferred";
      reason: "no-capable-model";
      exactCostCents: null;
      rationale: string;
    })
  | (DecisionBase & {
      status: "deferred";
      reason: "budget-exceeded";
      exactCostCents: number;
      rationale: string;
    });
