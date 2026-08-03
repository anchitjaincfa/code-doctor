# Platform branch integration contract

This branch deliberately does not import a trust kernel or analyzer that was absent from the scaffold.

- `/api/analyze` and `/api/scan` currently return a `PASSIVE_RESPONSE_CAPTURE` observation containing scope metadata only. They do not convert acquisition success into a security finding.
- During integration, feed `CapturedResponse` into the deterministic analyzer after acquisition. Keep acquisition unable to import analyzer, UI, commercial, tour, or lab modules.
- The committed live allowlist contains only `code-doctor-range.vercel.app`. Reconcile that exact value with the final consented range deployment before enabling the scan surface.
- Domain proof publication is library-only until durable challenge issuance is available. `mintShareableArtifact` requires an exact proof and re-runs its injected well-known adapter in the minting call.
- There is no durable shared rate limiter in this branch. Safety comes from the exact committed target allowlist plus per-request budgets. Do not expand the allowlist to arbitrary request input.
- `public/keys.json` is a deployment-neutral placeholder. The live `/api/verification-key` response is built from public environment variables. The private key is server-only and is never returned.
- Key history currently loads one active/historical record from environment. Before rotation, replace or extend the loader with committed multi-key history while retaining retired public keys and their validity windows.
- Artifact verification intentionally reports integrity, signature/key, freshness, and subject authorization separately. It makes no revocation claim.
- Consumers must treat `integrity` as self-consistency only and gate artifact origin on `signatureAndKey === "PASS"`.
- Any `WellKnownAdapter` must use the acquisition policy, public-address validation, pinned HTTPS transport, no redirects, a 512-byte cap, and the shared time budget. A direct unrestricted `fetch(url)` implementation is forbidden.
- TypeScript 6.0.3 and ESLint 9.39.5 are exact compatibility pins: the original TypeScript 7 / ESLint 10 pair was rejected by the current Next ESLint plugin stack in CI.
- The live transport deliberately supplies one already validated address through both Node lookup callback forms, including `all=true`. No second address is exposed, so Node has no family fallback target; the callback also refuses any hostname other than the normalized URL host. Do not add `autoSelectFamily` to `RequestOptions`: it is not part of the supported public type used by this project.
- Live responses are bounded by a 32 KiB parser/header budget, explicit raw header and trailer accounting, the cumulative body budget, an idle timeout, and an independent absolute deadline. Only unencoded bodies and ordinary single `chunked` transfer framing are accepted.
