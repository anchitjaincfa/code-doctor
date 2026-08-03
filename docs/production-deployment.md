# Manual production deployment

The production workflow builds both existing Vercel projects on GitHub-hosted runners and uploads only prebuilt output. It does not consume local disk and does not use Vercel's Git-linked build queue.

## Required GitHub Actions secrets

Configure these repository or protected-environment secrets before dispatching the workflow:

- VERCEL_TOKEN: a Vercel access token that can deploy both projects.
- VERCEL_ORG_ID: the owner/team ID shared by both projects.
- VERCEL_PRODUCT_PROJECT_ID: the existing Code Doctor product project ID.
- VERCEL_RANGE_PROJECT_ID: the existing consented range project ID.

The workflow never prints these values. It checks the IDs pulled by Vercel against the selected secret values without including either value in failure messages.

## Exact-SHA dispatch

The workflow has only the workflow_dispatch trigger. Select the branch, tag, or commit to deploy, enter its full lowercase 40-character SHA as expected_sha, and set confirm_production to true. The run fails before contacting Vercel unless:

1. expected_sha has the exact full-SHA format;
2. expected_sha equals github.sha for the selected dispatch ref;
3. the checked-out HEAD equals the same SHA; and
4. production deployment was explicitly confirmed.

Example after this workflow has been reviewed and merged to the selected ref:

    gh workflow run deploy-production.yml \
      --ref main \
      -f expected_sha=FULL_40_CHARACTER_SHA \
      -f confirm_production=true

Use the SHA printed by this command; do not use a branch name or abbreviated SHA as the input:

    gh api repos/anchitjaincfa/code-doctor/git/ref/heads/main --jq .object.sha

## Deployment order and gates

The workflow pins Vercel CLI 54.2.0 and performs vercel pull, vercel build --prod, and vercel deploy --prebuilt --prod for each project.

The range deploys first. Commands run from the repository root because the Vercel project setting rootDirectory: range applies to the CLI too. The workflow fails closed if the pulled range configuration does not report that exact root or if either project ID is cross-wired. Its smoke gate checks the exact committed HTML and JavaScript bodies plus the deliberately weak CSP, CORS, cookie, and disclosure headers.

The product deploys only after the range smoke gate passes. Its smoke gate checks:

- /, /check, /verify, and /lab return HTML;
- /api/health reports healthy and the exact selected commit;
- an unauthorized POST /api/scan is refused with TARGET_NOT_AUTHORIZED, creates no run, and contains no claims key at any depth; and
- a structurally valid but bogus artifact sent to POST /api/verify returns separate integrity, signatureAndKey, freshness, and subjectAuthorization verdicts.

Every deployment carries githubCommitSha metadata. The product also receives the non-sensitive CODE_DOCTOR_DEPLOYMENT_SHA runtime variable; /api/health exposes it as deployment.commitSha, with Vercel's VERCEL_GIT_COMMIT_SHA as a fallback. Smoke tests require the metadata and public health marker to equal expected_sha.

## URLs, aliases, and rollback

Each deploy step captures the canonical deployment URL from Vercel CLI stdout as a job output. The final job writes the range URL, product URL, and commit SHA to the GitHub Actions step summary. Tokens never enter an output.

A --prod deployment automatically moves the project's production domains to the new deployment. The smoke verifier queries the authenticated deployment record and requires the exact project, production target, commit metadata, and assigned aliases. Because canonical deployment hostnames may be protected, HTTP smoke tests never use that raw hostname. They deterministically select an assigned public production alias, prefer the stable Vercel project alias for product checks, and fail closed when no usable alias exists. The range gate also requires code-doctor-range.vercel.app among those aliases.

If a smoke check fails after Vercel has moved an alias, stop and inspect the failed run. Restore the affected project's previous known-good production deployment from the Vercel dashboard's Rollback action, or with Vercel CLI 54.2.0:

    VERCEL_ORG_ID=... VERCEL_PROJECT_ID=... \
      npx --yes vercel@54.2.0 rollback PREVIOUS_DEPLOYMENT_URL --token "$VERCEL_TOKEN"

Rollback repoints the production aliases; it does not rebuild the previous deployment. Roll back the range if its gate failed. The product is not attempted in that case. If the product gate failed, roll back the product and retain both failed deployment URLs from the Actions run for diagnosis. Do not delete either deployment until the failure is understood.
