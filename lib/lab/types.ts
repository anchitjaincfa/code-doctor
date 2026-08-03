export type Capability =
  | "codeReasoning"
  | "securityReasoning"
  | "longContext"
  | "toolUse"
  | "structuredOutput";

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
  clearsFloor: boolean;
  estimatedCostCents: number;
  reasons: string[];
}

export type RouteDecision =
  | {
      status: "selected";
      policyVersion: string;
      taskClass: TaskClass;
      selected: ModelProfile;
      estimatedCostCents: number;
      rationale: string;
      candidates: CandidateAudit[];
    }
  | {
      status: "deferred";
      policyVersion: string;
      taskClass: TaskClass;
      estimatedCostCents: number;
      rationale: string;
      candidates: CandidateAudit[];
    };
