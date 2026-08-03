# Code Doctor - Consolidated Product and Engineering Plan

This plan incorporates four adversarial planning debates with Claude. The final planning verdict was GO WITH CONDITIONS.

## 1. Problem and wedge

The primary buyer is a nontechnical software owner at a trust event: contractor handoff, first meaningful revenue, enterprise diligence, acquisition, or an unexplained incident. The first job is not to pronounce an application secure. It is to answer a narrower, falsifiable question:

> What did this public surface reveal in a bounded, authorized observation, and which high-consequence areas remain unknown?

The first real wedge is a passive public-response inspector backed by a versioned methodology and signed, short-lived artifacts. A rich tour demonstrates shipped behavior only. Credentialed configuration connectors, repository history, remediation, and continuous monitoring remain a documented roadmap until their controls are real.

## 2. Product constitution

1. No claim without evidence. Each result names the check, scope, observation time, freshness, evidence recipe, redaction policy, and catalog version.
2. Failure never becomes a clean result. Incomplete, refused, failed, timed-out, rate-limited, or budget-exhausted runs cannot emit NOT_OBSERVED.
3. Absence of observation is not absence of risk. Unknown and high-consequence coverage precedes observed coverage in the DOM and on mobile.
4. Commerce cannot touch the denominator. Pricing and connection calls-to-action cannot affect applicability, consequence rank, state, order, or methodology copy.
5. Real and illustrative records are disjoint by construction. They have separate factories, namespaces, identities, module boundaries, and export rules.
6. Authorization precedes acquisition. Network scanning is allowed only for a committed allowlist or a subject whose control has been demonstrated.

## 3. State model

Run states:
PLANNED -> AUTHORIZED -> BUDGETED -> EXECUTING -> COMPLETED | INCONCLUSIVE | REFUSED | FAILED.

Claim states:
- EXPOSED_CONFIRMED: directly observed and reproducible
- EXPOSED_INDICATED: a heuristic signal requiring review
- EXPECTED_PUBLIC: intentionally public material whose safety depends on an unobserved control
- NOT_OBSERVED: a completed named check saw no matching condition
- INCONCLUSIVE: work began but could not decide
- UNVERIFIABLE_WITHOUT: cannot be checked with the present authorization or capability
- NOT_APPLICABLE: excluded only with evidence
- SUPPRESSED: actor, reason, and expiry required

Freshness is orthogonal. Stale observations never render as current. A claimed remediation cannot move to NOT_OBSERVED without a fresh run.

## 4. Launch acquisition tiers

Tier A - Paste a response:
The default public path accepts bounded response headers and HTML as user-supplied text. Analysis is genuine, deterministic, and causes no network request.

Tier B - Authorized range:
Anonymous live egress is limited to an allowlist of targets that explicitly permit inspection, including a dedicated Code Doctor Range Vercel project. Anything else is refused with TARGET_NOT_AUTHORIZED.

Tier C - Proved domain:
Arbitrary public targets require domain-control proof before acquisition. Proof uses an HMAC challenge verified through an exact .well-known route or DNS TXT. The proof is re-executed in the minting request and recorded as a signed field.

All live requests use ports 80/443, reject userinfo/IP literals/special-use names and addresses, pin a filtered DNS result, revalidate redirects, cap redirect/request count, decoded bytes, and time, identify the scanner in User-Agent, and never crawl, submit forms, guess paths, or fetch source maps.

## 5. Deterministic check catalog

Launch checks cover:
- TLS/HTTPS observation and HTTP upgrade
- HSTS
- CSP and unsafe directives
- clickjacking controls (frame-ancestors / X-Frame-Options)
- X-Content-Type-Options
- Referrer-Policy
- Permissions-Policy
- dangerous CORS combinations
- Set-Cookie Secure, HttpOnly, and SameSite attributes
- framework/server disclosure
- inline hydration data and high-confidence secret-shaped values
- source-map references (reference presence only; accessibility is not claimed)

Supabase handling is explicit:
- decoded role=anon is informational EXPECTED_PUBLIC with an RLS caveat
- role=service_role is EXPOSED_CONFIRMED
- undecodable is EXPOSED_INDICATED
- the product never recommends rotating an anon key unless its role is known

The denominator is the full pinned catalog minus only evidence-bearing NOT_APPLICABLE exclusions. Checks not observable from a passive response remain visible as unknown; they never disappear.

## 6. Owner experience

Public routes:
- Home and paste/live Check
- Methodology and versioned Catalog
- Verify a signed record
- Pricing
- Security, privacy, terms, abuse/opt-out contact

Owner routes:
- Overview
- Applications
- Inspections
- Results
- Coverage
- Connections
- Activity

Result screens do not show a numeric grade, progress ring, or green status. Scope is the headline. On a null result the highest-consequence unknowns render before observed checks:

"We looked at one thing: the public response from example.com. In that response we found nothing exposed. Most ways an app leaks customer data are invisible from outside, and we did not look at them."

Every result card uses a fixed order: state label, plain claim, business consequence, redacted evidence, scope and limits, action and do-not-do copy, optional read-only reproduction, technical details, timestamp and catalog version.

Illustrative tour rules:
- /tour namespace and reserved .invalid identities
- visible per-card watermark and page hatch, including cropped screenshots
- [Tour] browser title
- export/share controls absent from the DOM
- only shipped features have populated examples
- roadmap features render empty Planned cards

## 7. Signed artifacts

Manifests use RFC 8785 JCS over a restricted grammar: strings, safe integers, booleans, null, arrays, and objects with sorted keys. Floats, exponents, NaN, and undefined are rejected. Timestamps are RFC 3339 UTC strings.

Each artifact contains SHA-256 digest metadata and an Ed25519 signature from a private key held only in Vercel environment storage. The committed public key history records fingerprints and validity windows.

Verification renders separate verdicts for:
1. structural integrity and digest
2. signature and historical key
3. freshness / expiry
4. subject authorization / domain control

The verifier states what a signature does not prove. Launch artifacts expire after seven days. Revocation is not claimed until durable scan history exists.

## 8. Token Saver Lab

The lab is a separate /lab surface, absent from owner navigation and incapable of importing the security catalog, analyzer, or manifest modules.

Launch behavior is real and deterministic:
- versioned model capability/evaluation fixtures
- task classes and minimum capability floors
- routing rationale and audit rows
- budget pressure may defer but never downgrade below the floor
- cross-tenant cache reuse is disabled by design

Savings charts, context-cache economics, batching estimates, and change-set economics remain Planned until they operate on user-supplied real usage.

## 9. Architecture

Import direction:
catalog -> kernel -> analyzer -> acquisition -> manifest -> routes -> UI.

commercial, tour, and lab are leaves. Nothing in the security core imports them.

Launch runtime:
- Next.js App Router and TypeScript
- pure deterministic domain modules
- Vercel Node route handlers
- Zod at external boundaries
- managed durable rate-limit/challenge storage if available; otherwise the corresponding public claim/surface is removed
- GitHub Actions for lint, typecheck, unit, component, browser, accessibility, and build checks
- two Vercel projects: product and consented range

Production extensions:
- authentication and multi-tenant PostgreSQL
- durable queues and isolated scanner/repository workers
- network-layer egress policy
- encrypted short-retention artifact storage
- GitHub App and read-only Vercel/Supabase/Firebase/Stripe/Clerk connectors
- scheduled checks, deployment regression, notifications
- signed coverage statements with revocation
- remediation briefs, independent provider marketplace, and billing

## 10. Threat and control map

- SSRF / metadata: authorization tiers, special-range rejection, DNS resolve/filter/pin, redirect revalidation
- open scanner / reflection: allowlist or domain proof before acquisition, identifying UA, request/byte/time budgets, durable quotas when enabled
- DNS rebinding: pinned approved address with SNI/Host
- secret capture: fingerprint and masked rendering only; raw matches are not stored
- prompt injection: models cannot set findings and scanned content is never trusted instruction
- false-positive outage: state distinction, role-aware Supabase logic, explicit do-not-do copy
- artifact forgery: canonical bytes, SHA-256, Ed25519, independent verifier, key history
- stale reuse: signed observation and expiry clocks; expired records do not present observations as current
- illustrative confusion: module and route separation, watermark, invalid identity, no export
- commercial pressure: schema separation and byte-identical results with commercial mapping present/absent
- supply chain: exact versions, remote CI, dependency review, restricted imports

## 11. Test and release gates

Trust kernel:
- state-transition property tests
- no NOT_OBSERVED or null headline from incomplete work
- coverage equation and evidence-bearing inapplicability
- real/illustrative factory disjointness
- full-render result text is sourced from trust-copy constants
- forbidden result claims: secure, safe, protected, all clear, passed

Analyzer:
- positive, negative, and inconclusive fixture for every check
- Supabase anon/service_role/undecodable/absent
- redaction and no raw-secret emission

Acquisition:
- at least 60 SSRF/special-address/redirect cases
- all named failure states
- request, redirect, byte, decoded-byte, and time budgets
- target-policy refusal before egress

Manifest:
- deterministic digest across runners
- independent verifier imports no product code
- one-bit mutation and wrong-key failure
- domain-control success against the consented range and live refusal for an unproved subject
- expired-record behavior

UI:
- unknown precedes checked in DOM and under 900px
- no result-state green token
- no horizontal overflow at 320px
- complete keyboard path and axe serious/critical clean
- tour crawl and module-graph isolation

Release evidence:
- GitHub Actions and Vercel deployment reference the same commit SHA
- live health endpoint
- live range scan with provenance=real
- golden finding diff and range request log
- signed artifact round trip through live verifier
- incomplete/failure target produces no null claim
- methodology exposes exact catalog and limitations

## 12. Pricing and rollout

Diagnosis uses flat per-application pricing with a defined scan envelope; fees do not change with finding count or severity. The product does not sell repairs in the owner surface. The first-party launch metrics are refusal reasons, tier selection, result-to-verification round trips, and unknown-category comprehension. No third-party tracker runs on result, artifact, or verification surfaces.

Rollout order:
1. paste analyzer and consented range
2. domain proof and signed records
3. authenticated durable history
4. scheduled regression monitoring
5. credentialed configuration connectors
6. revocation
7. remediation/provider workflows
8. Token Saver economics over real usage

## 13. Explicit non-goals at launch

Not a certification, pentest, vulnerability scanner, repo-history scanner, authenticated behavior scanner, or remediation service. It does not claim absence of risk, does not scan an unproved arbitrary target, does not persist customer evidence, and does not claim revocation or continuous monitoring.
