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
import { TASK_CLASSES } from "@/lib/lab/catalog";
import { routeTask } from "@/lib/lab/router";
import { CAPABILITIES } from "@/lib/lab/types";
import styles from "./lab.module.css";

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
  const selectedId = decision.status === "selected" ? decision.selected.id : null;
  const evaluationVersions = [...new Set(decision.candidates.map((item) => item.evaluationVersion))];

  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <Link href="/" className={styles.back}>
          <ArrowLeft aria-hidden="true" size={16} /> Code Doctor
        </Link>
        <span className={styles.kicker}>
          <Beaker aria-hidden="true" size={15} /> Isolated operator experiment
        </span>
      </header>

      <section className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>Token Saver Lab / policy {decision.policyVersion}</p>
          <h1>Choose the least-cost route that clears every floor, or defer.</h1>
        </div>
        <p>
          This router cannot alter a finding. Its module boundary is checked in CI. Fixture
          prices and evaluation scores make each routing decision reproducible.
        </p>
      </section>

      <section className={styles.grid}>
        <article className={styles.card}>
          <div className={styles.cardTitle}>
            <Route aria-hidden="true" size={18} /> Route a task
          </div>
          <label className={styles.control}>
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
          <p className={styles.description}>{decision.taskClass.description}</p>
          <div className={styles.floorList} aria-label="Capability floors">
            {CAPABILITIES.map((capability) => (
              <span key={capability}>
                {capability} <strong>{decision.taskClass.minimum[capability]}</strong>
              </span>
            ))}
          </div>
          <label className={styles.control}>
            Maximum run cost <strong>{budget} cents</strong>
            <input
              aria-valuetext={budget + " cents"}
              type="range"
              min="0"
              max="40"
              value={budget}
              onChange={(event) => setBudget(Number(event.target.value))}
            />
          </label>
          <div className={styles.volume}>
            <span>Estimated input</span>
            <strong>24,000 tokens</strong>
            <span>Estimated output</span>
            <strong>3,000 tokens</strong>
          </div>
        </article>

        <article className={styles.decision}>
          <p className={styles.eyebrow}>
            {decision.status === "selected" ? "Route selected" : "Task deferred"}
          </p>
          <h2>
            {decision.status === "selected"
              ? decision.selected.label
              : decision.reason === "budget-exceeded"
                ? "Capable route exceeds budget"
                : "No evaluated route clears the floor"}
          </h2>
          <p>{decision.rationale}</p>
          <div className={styles.decisionMeta}>
            <span>
              <CircleDollarSign aria-hidden="true" size={16} />
              {decision.exactCostCents === null
                ? "No capable cost available"
                : decision.exactCostCents.toFixed(2) + " cents estimated"}
            </span>
            <span>
              <ShieldCheck aria-hidden="true" size={16} />
              {decision.taskClass.risk} risk floor
            </span>
          </div>
        </article>
      </section>

      <section className={styles.candidates} aria-labelledby="audit-heading">
        <div className={styles.sectionHead}>
          <div>
            <p className={styles.eyebrow}>Decision audit</p>
            <h2 id="audit-heading">Every candidate and every rejection reason.</h2>
          </div>
          <span>
            Fixture price list / evaluations: {evaluationVersions.join(", ")}
          </span>
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Candidate</th>
                <th scope="col">Estimated cost</th>
                <th scope="col">Decision</th>
                <th scope="col">Floor detail</th>
              </tr>
            </thead>
            <tbody>
              {decision.candidates.map((candidate) => {
                const selected = candidate.modelId === selectedId;
                const deferredForBudget =
                  decision.status === "deferred" &&
                  decision.reason === "budget-exceeded" &&
                  candidate.clearsFloor &&
                  candidate.exactCostCents === decision.exactCostCents;
                return (
                  <tr key={candidate.modelId}>
                    <th scope="row">
                      {candidate.label}
                      <span className={styles.lane}>{candidate.lane}</span>
                    </th>
                    <td>{candidate.exactCostCents.toFixed(4)} cents</td>
                    <td>
                      {selected
                        ? "Selected"
                        : deferredForBudget
                          ? "Deferred over budget"
                          : "Not selected"}
                    </td>
                    <td className={candidate.clearsFloor ? styles.clears : styles.below}>
                      {candidate.clearsFloor
                        ? "Clears every declared floor"
                        : candidate.reasons.join("; ")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.planned}>
        <article>
          <span>Planned</span>
          <h3>Usage-backed savings</h3>
          <p>Requires user-supplied real usage. No illustrative savings claim is shown.</p>
        </article>
        <article>
          <span>Planned</span>
          <h3>Context reuse economics</h3>
          <p>Requires tenant-isolated measurements and explicit cache provenance.</p>
        </article>
        <article>
          <span>Planned</span>
          <h3>Change-set batching</h3>
          <p>Will group by blast radius and rollback, never merely by token efficiency.</p>
        </article>
      </section>

      <footer className={styles.footer}>
        Isolated operator experiment. CI rejects imports from this Lab into inspection,
        pricing, manifest, and owner-result modules.
      </footer>
    </main>
  );
}
