import type { Run, RunState } from "./types";

const transitions: Readonly<Record<RunState, readonly RunState[]>> = {
  PLANNED: ["AUTHORIZED"],
  AUTHORIZED: ["BUDGETED"],
  BUDGETED: ["EXECUTING"],
  EXECUTING: ["COMPLETED", "INCONCLUSIVE", "REFUSED", "FAILED"],
  COMPLETED: [],
  INCONCLUSIVE: [],
  REFUSED: [],
  FAILED: [],
};

export function canTransition(from: RunState, to: RunState): boolean {
  return transitions[from].includes(to);
}

export function transitionRun(run: Run, to: RunState, changedAt: string): Run {
  if (!canTransition(run.state, to)) throw new Error(`Illegal run transition: ${run.state} -> ${to}`);
  if (Number.isNaN(Date.parse(changedAt))) throw new Error("Run transition time must be an ISO timestamp");
  return Object.freeze({ ...run, state: to, stateChangedAt: changedAt });
}

export function isTerminalRun(run: Run): boolean {
  return transitions[run.state].length === 0;
}

export function isCompletedRun(run: Run): boolean {
  return run.state === "COMPLETED";
}
