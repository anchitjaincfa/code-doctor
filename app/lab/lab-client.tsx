"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Beaker,
  CircleDollarSign,
  Route,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { MODEL_PROFILES, TASK_CLASSES } from "@/lib/lab/catalog";
import { routeTask } from "@/lib/lab/router";

export function LabClient() {
  const [taskClassId, setTaskClassId] = useState("explain-finding");
  const [budget, setBudget] = useState(12);
  const decision = useMemo(
    () =>
      routeTask({
        taskClassId,
        estimatedInputTokens: 24_000,
        estimatedOutputTokens: 3_000,
        maximumCostCents: budget,
      }),
    [budget, taskClassId],
  );

  return (
    <main className="lab-shell">
      <header className="lab-header">
        <Link href="/" className="lab-back">
          <ArrowLeft size={16} /> Code Doctor
        </Link>
        <span className="lab-kicker">
          <Beaker size={15} /> Isolated operator experiment
        </span>
      </header>

      <section className="lab-hero">
        <div>
          <p className="lab-eyebrow">Token Saver Lab / policy 2026.08.1</p>
          <h1>Spend less without lowering the floor.</h1>
        </div>
        <p>
          This router cannot alter a finding. It chooses the least-cost evaluated model
          that clears every declared capability floor, or it defers the task.
        </p>
      </section>

      <section className="lab-grid">
        <article className="lab-card lab-controls">
          <div className="lab-card-title">
            <Route size={18} /> Route a task
          </div>
          <label>
            Task class
            <select
              value={taskClassId}
              onChange={(event) => setTaskClassId(event.target.value)}
            >
              {TASK_CLASSES.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Maximum run cost <strong>{budget} cents</strong>
            <input
              aria-label="Maximum run cost in cents"
              type="range"
              min="0"
              max="40"
              value={budget}
              onChange={(event) => setBudget(Number(event.target.value))}
            />
          </label>
          <div className="lab-volume">
            <span>Estimated input</span>
            <strong>24,000 tokens</strong>
            <span>Estimated output</span>
            <strong>3,000 tokens</strong>
          </div>
        </article>

        <article className={"lab-card lab-decision " + decision.status}>
          <p className="lab-eyebrow">
            {decision.status === "selected" ? "Route selected" : "Task deferred"}
          </p>
          <h2>
            {decision.status === "selected"
              ? decision.selected.label
              : "No lower route taken"}
          </h2>
          <p>{decision.rationale}</p>
          <div className="lab-decision-meta">
            <span>
              <CircleDollarSign size={16} /> {decision.estimatedCostCents.toFixed(2)} cents
              estimated
            </span>
            <span>
              <ShieldCheck size={16} /> {decision.taskClass.risk} risk floor
            </span>
          </div>
        </article>
      </section>

      <section className="lab-candidates" aria-label="Routing audit">
        <div className="lab-section-head">
          <div>
            <p className="lab-eyebrow">Decision audit</p>
            <h2>Every candidate, including the rejected ones.</h2>
          </div>
          <span>Evaluation fixture: eval-2026.08</span>
        </div>
        <div className="lab-table">
          {decision.candidates.map((candidate) => {
            const model = MODEL_PROFILES.find((item) => item.id === candidate.modelId);
            return (
              <div className="lab-row" key={candidate.modelId}>
                <div>
                  <strong>{model?.label}</strong>
                  <span>{model?.lane}</span>
                </div>
                <div>{candidate.estimatedCostCents.toFixed(2)} cents</div>
                <div className={candidate.clearsFloor ? "clears" : "below"}>
                  {candidate.clearsFloor
                    ? "Clears every floor"
                    : candidate.reasons[0]}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="lab-planned">
        <article>
          <span>Planned</span>
          <h3>Usage-backed savings</h3>
          <p>Will require user-supplied real usage. No illustrative savings claim is shown.</p>
        </article>
        <article>
          <span>Planned</span>
          <h3>Context reuse economics</h3>
          <p>Will require tenant-isolated measurements and explicit cache provenance.</p>
        </article>
        <article>
          <span>Planned</span>
          <h3>Change-set batching</h3>
          <p>Will group by blast radius and rollback, never merely by token efficiency.</p>
        </article>
      </section>

      <footer className="lab-footer">
        The Lab is absent from owner reports, pricing, manifests, and inspection decisions.
      </footer>
    </main>
  );
}
