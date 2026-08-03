# Platform integration contract

The public check now connects bounded acquisition to the deterministic analyzer and renders only the returned evidence contract.

- `/api/analyze` captures the user-supplied URL, status, headers, and bounded body without requesting the source URL. `/api/scan` performs live acquisition only after the exact committed target is authorized. Both convert a structurally complete capture into versioned analyzer claims, evidence, coverage, scope, and explicit limitations.
- Acquisition success is never a security finding. The orchestrator independently executes every passive catalog check, leads with unknown or inconclusive claims, and returns no overall safety verdict.
- A structurally incomplete live capture becomes an inconclusive run before claim-bearing output. Pasted content is explicitly user-supplied provenance and is never represented as live acquisition.
- The public `/check` client validates the API response contract before rendering it. Paste mode sends only parsed supplied text to `/api/analyze`; live mode exposes only `code-doctor-range.vercel.app` and no arbitrary target field. Results are current-session only and no signed record is minted.
- The committed live allowlist contains only `code-doctor-range.vercel.app`. Reconcile that exact value with the final consented range deployment before enabling the scan surface in a deployment.
- Domain proof publication is library-only until durable challenge issuance is available. `mintShareableArtifact` requires an exact proof and re-runs its injected well-known adapter in the minting call.
- There is no durable shared rate limiter. Safety comes from the exact committed target allowlist plus per-request budgets. Do not expand the allowlist to arbitrary request input.
- `public/keys.json` is a deployment-neutral placeholder. The live `/api/verification-key` response is built from public environment variables. The private key is server-only and is never returned.
- Key history currently loads one active/historical record from environment. Before rotation, replace or extend the loader with committed multi-key history while retaining retired public keys and their validity windows.
- Artifact verification intentionally reports integrity, signature/key, freshness, and subject authorization separately. It makes no revocation claim.
- Consumers must treat `integrity` as self-consistency only and gate artifact origin on `signatureAndKey === "PASS"`.
- Any `WellKnownAdapter` must use the acquisition policy, public-address validation, pinned HTTPS transport, no redirects, a 512-byte cap, and the shared time budget. A direct unrestricted `fetch(url)` implementation is forbidden.
- TypeScript 6.0.3 and ESLint 9.39.5 are exact compatibility pins: the original TypeScript 7 / ESLint 10 pair was rejected by the current Next ESLint plugin stack in CI.
- The live transport supplies one already validated address through both Node lookup callback forms, including `all=true`. No second address is exposed, so Node has no family fallback target; the callback also refuses any hostname other than the normalized URL host. Do not add `autoSelectFamily` to `RequestOptions`: it is not part of the supported public type used by this project.
- Live responses are bounded by a 32 KiB parser/header budget, explicit raw header and trailer accounting, the cumulative body budget, an idle timeout, and an independent absolute deadline. Only unencoded bodies and ordinary single `chunked` transfer framing are accepted.
