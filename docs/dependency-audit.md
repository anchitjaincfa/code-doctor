# Production dependency and license audit

Reviewed August 3, 2026 against the release-hardening package metadata. Versions are exact production pins; license metadata is recorded from package entries in `package-lock.json`.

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

## Security overrides

The latest stable Next.js release available during this review, 16.2.12, declares PostCSS 8.4.31 and optional Sharp `^0.34.5`. GitHub's production audit identifies those ranges as affected by high-severity advisories. Until a compatible stable Next.js release updates them, the root lockfile deliberately overrides:

| Transitive runtime package | Pinned override | Declared license |
| --- | ---: | --- |
| `postcss` | 8.5.25 | MIT |
| `sharp` | 0.35.3 | Apache-2.0 |

The production build and browser suite are release gates for compatibility with these overrides. CI runs `npm audit --omit=dev --audit-level=high` from the committed lockfile and fails for high or critical production advisories.

Any dependency or lockfile change requires regenerating this inventory and the audit evidence for the new exact commit.
