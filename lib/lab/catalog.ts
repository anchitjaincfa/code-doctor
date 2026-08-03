import type { ModelProfile, TaskClass } from "./types";

export const ROUTING_POLICY_VERSION = "2026.08.1";

export const MODEL_PROFILES: readonly ModelProfile[] = [
  {
    id: "swift-small",
    label: "Swift Small",
    lane: "economy",
    evaluationVersion: "eval-2026.08",
    capabilities: {
      codeReasoning: 2,
      securityReasoning: 1,
      longContext: 2,
      toolUse: 2,
      structuredOutput: 4,
    },
    inputCostPerMillion: 0.25,
    outputCostPerMillion: 1.2,
  },
  {
    id: "core-reasoner",
    label: "Core Reasoner",
    lane: "balanced",
    evaluationVersion: "eval-2026.08",
    capabilities: {
      codeReasoning: 4,
      securityReasoning: 4,
      longContext: 4,
      toolUse: 4,
      structuredOutput: 4,
    },
    inputCostPerMillion: 2.2,
    outputCostPerMillion: 9.5,
  },
  {
    id: "deep-architect",
    label: "Deep Architect",
    lane: "frontier",
    evaluationVersion: "eval-2026.08",
    capabilities: {
      codeReasoning: 5,
      securityReasoning: 5,
      longContext: 5,
      toolUse: 5,
      structuredOutput: 5,
    },
    inputCostPerMillion: 7.5,
    outputCostPerMillion: 30,
  },
] as const;

export const TASK_CLASSES: readonly TaskClass[] = [
  {
    id: "format-report",
    label: "Format a bounded report",
    description: "Turn deterministic findings into a fixed owner-facing structure.",
    risk: "routine",
    minimum: {
      codeReasoning: 1,
      securityReasoning: 1,
      longContext: 1,
      toolUse: 1,
      structuredOutput: 4,
    },
  },
  {
    id: "explain-finding",
    label: "Explain a finding",
    description: "Explain evidence without changing its technical state.",
    risk: "important",
    minimum: {
      codeReasoning: 3,
      securityReasoning: 3,
      longContext: 3,
      toolUse: 2,
      structuredOutput: 3,
    },
  },
  {
    id: "draft-change-plan",
    label: "Draft a change plan",
    description: "Plan independent, reversible changes; never apply them automatically.",
    risk: "critical",
    minimum: {
      codeReasoning: 5,
      securityReasoning: 5,
      longContext: 4,
      toolUse: 4,
      structuredOutput: 4,
    },
  },
] as const;
