# Code Doctor

Code Doctor is a proof-carrying public-surface inspection product for software owners who cannot independently audit their applications. It separates what was observed, what was not observed, and what could not be checked. It never describes a bounded check as a security certification.

- Product: [code-doctor-three.vercel.app](https://code-doctor-three.vercel.app)
- Authorized demonstration range: [code-doctor-range.vercel.app](https://code-doctor-range.vercel.app)
- CI: [GitHub Actions](https://github.com/anchitjaincfa/code-doctor/actions)
- Release process: [docs/release-runbook.md](docs/release-runbook.md)
- Security reporting: [SECURITY.md](SECURITY.md)

The repository is private. A live URL can lag the branch until the corresponding Vercel deployment is promoted; the runbook requires an exact commit-to-deployment check.

## Shipped versus planned

| Surface | Shipped in the repository | Explicitly planned / not yet claimed |
| --- | --- | --- |
| Public explanation | Home, methodology, pricing disclosure, security, privacy, terms, illustrative tour, and record-verifier routes | Editorial expansion and localization |
| Check experience | Connected paste-response and exact allowlisted range flows; bounded parsing; current-session real-evidence rendering on `/check` | No durable history or public signed-record export today |
| Deterministic analysis | Versioned check catalog and analyzer connected to both bounded acquisition paths, with unit and browser tests | Broader catalog and credentialed configuration analysis |
| Live acquisition | HTTPS-only, pinned-address transport and exact committed allowlist for `code-doctor-range.vercel.app`; the UI offers no arbitrary target field | Arbitrary targets remain refused; durable domain-proof issuance is not shipped |
| Verification | Four independent verdicts: integrity, signature/key, freshness, and subject authorization | Multi-key operational rotation and revocation service |
| Evidence sharing | Signed artifact library and environment-backed public verification key endpoint | Public export/share controls are not shipped; the current check mints no record and the tour has no export |
| Accounts and storage | No account and no durable inspection history | Opt-in durable history, access controls, retention settings, and deletion workflow |
| Commercial surface | Truthful preview pricing disclosure | Paid checkout and subscriptions |
| Token Saver Lab | Isolated deterministic routing lab at `/lab`; it cannot influence findings | Additional evaluation fixtures and model adapters |
| Telemetry | No application telemetry or analytics SDK | Any future observability must be disclosed and must not track result or verification content |

## API surface

| Method and route | Current contract |
| --- | --- |
| `GET /api/health` | No-store health, acquisition-policy, and manifest-capability summary |
| `POST /api/analyze` | Validates a supplied URL, status, headers, and bounded body, then returns versioned deterministic claims, evidence, coverage, and explicit limits |
| `POST /api/scan` | Runs bounded live acquisition only for the exact committed demonstration target, then applies the same deterministic analyzer contract |
| `POST /api/verify` | Deterministically evaluates a submitted signed artifact and keeps four verdict dimensions separate |
| `GET /api/verification-key` | Publishes the configured public verification key record; never returns a private key |

Request details and integration constraints are documented in [docs/platform-integration.md](docs/platform-integration.md). None of these endpoints produces an overall safety verdict.

## Product principles

- Scope leads; results follow.
- No claim without evidence, freshness, and a versioned check definition.
- Incomplete work never produces a clean claim.
- Unknown, high-consequence surfaces appear before observed coverage.
- Commerce cannot influence the check catalog, applicable universe, ordering, or copy.
- Real and illustrative data use disjoint factories and route namespaces.
- Authorization precedes network acquisition.
- No claim-bearing badge, no green result state, and no numeric security grade.

See [PLAN.md](PLAN.md) for the architecture, threat model, release gates, and explicit roadmap.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local Next.js development server |
| `npm run lint` | Run the repository ESLint policy |
| `npm run typecheck` | Type-check without emitting files |
| `npm test` | Run deterministic Vitest suites; browser specs are excluded |
| `npm run build` | Produce the production Next.js build |
| `npm run test:e2e` | Run the connected-check plus desktop/mobile release and accessibility browser suites |
| `npm run audit:prod` | Fail on high or critical production-dependency advisories |
| `npm run verify` | Run lint, typecheck, unit tests, and the production build |

## Development and deployment evidence

This repository is built and verified on GitHub Actions and Vercel. The original implementation is intentionally remote-only: no project checkout or build artifact is created on the owner's computer.

For a release, replace the evidence placeholders below in the release record—not in product copy:

- final commit: `<final-commit-sha>`
- product deployment: `<vercel-product-deployment-url-for-final-commit>`
- range deployment: `https://code-doctor-range.vercel.app`
- required checks: `<github-actions-run-url-for-final-commit>`
- independent review: `<claude-opus-exact-diff-review-reference>`
