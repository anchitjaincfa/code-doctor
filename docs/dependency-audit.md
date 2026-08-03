# Production dependency and license audit

Reviewed August 3, 2026 against the lockfile rooted at the release-hardening base. Versions are exact production pins; license metadata is recorded from each direct package entry in `package-lock.json`.

| Direct runtime package | Version | Declared license |
| --- | ---: | --- |
| `lucide-react` | 1.28.0 | ISC |
| `next` | 16.2.12 | MIT |
| `react` | 19.2.8 | MIT |
| `react-dom` | 19.2.8 | MIT |
| `recharts` | 3.10.1 | MIT |
| `undici` | 8.9.0 | MIT |
| `zod` | 4.4.3 | MIT |

No direct runtime dependency is an analytics, advertising, session-replay, or product-telemetry SDK. This inventory is not a legal opinion and does not replace review of transitive licenses for redistribution.

CI runs `npm audit --omit=dev --audit-level=high` from the committed lockfile and fails the release gate for high or critical production advisories. Any dependency or lockfile change requires regenerating this table and the audit evidence for the new exact commit.
