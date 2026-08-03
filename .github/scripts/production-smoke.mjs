#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";

const SHA_PATTERN = /^[0-9a-f]{40}$/;
const RANGE_ALIAS = "code-doctor-range.vercel.app";
const VERIFICATION_DIMENSIONS = Object.freeze([
  "integrity",
  "signatureAndKey",
  "freshness",
  "subjectAuthorization",
]);
const RETRIES = 12;
const RETRY_DELAY_MS = 5_000;

function invariant(condition, message) {
  if (!condition) throw new Error(message);
}

export function validateExactSha(expectedSha, dispatchSha, checkedOutSha, confirmation) {
  invariant(SHA_PATTERN.test(expectedSha), "expected_sha must be a full lowercase 40-character commit SHA.");
  invariant(expectedSha === dispatchSha, "expected_sha does not equal github.sha for the selected dispatch ref.");
  invariant(expectedSha === checkedOutSha, "The checked-out commit does not equal expected_sha.");
  invariant(confirmation === "true", "Production deployment was not explicitly confirmed.");
}

export function normalizeDeploymentUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl).trim());
  } catch {
    throw new Error("Vercel CLI did not return a valid deployment URL.");
  }
  invariant(parsed.protocol === "https:", "The deployment URL must use HTTPS.");
  invariant(!parsed.username && !parsed.password, "The deployment URL must not contain credentials.");
  invariant(parsed.pathname === "/" && !parsed.search && !parsed.hash, "The deployment URL must be an origin.");
  invariant(parsed.hostname.endsWith(".vercel.app"), "The deployment URL must be a Vercel deployment hostname.");
  return parsed.origin;
}

export function validateProjectConfiguration(configuration, kind, expectedProjectId, expectedOrgId) {
  invariant(configuration && typeof configuration === "object", "Vercel project configuration is invalid.");
  invariant(
    configuration.projectId === expectedProjectId && configuration.orgId === expectedOrgId,
    "Pulled Vercel project binding does not match the selected project secrets.",
  );
  const rootDirectory = configuration.settings?.rootDirectory;
  if (kind === "range") {
    invariant(
      typeof rootDirectory === "string" && rootDirectory.replace(/\/+$/, "") === "range",
      "The range Vercel project must have rootDirectory set to range.",
    );
  } else {
    invariant(kind === "product", "Unknown Vercel project kind.");
    invariant(
      rootDirectory === null || rootDirectory === undefined || rootDirectory === "" || rootDirectory === ".",
      "The product Vercel project must use the repository root.",
    );
  }
}

export function objectContainsKey(value, key) {
  if (!value || typeof value !== "object") return false;
  if (Object.prototype.hasOwnProperty.call(value, key)) return true;
  return Object.values(value).some((nested) => objectContainsKey(nested, key));
}

export function validateVerificationPayload(payload) {
  invariant(payload?.ok === true, "The verify API did not return ok=true.");
  invariant(payload.verification && typeof payload.verification === "object", "Verification result is missing.");
  for (const dimension of VERIFICATION_DIMENSIONS) {
    const verdict = payload.verification[dimension];
    invariant(verdict && typeof verdict === "object", "A required verification dimension is missing.");
    invariant(
      ["PASS", "FAIL", "INCONCLUSIVE"].includes(verdict.status) &&
        typeof verdict.reason === "string" &&
        verdict.reason.length > 0,
      "A verification dimension is malformed.",
    );
  }
}

export function validateDeploymentMetadata(deployment, expectedSha, expectedProjectId) {
  invariant(deployment && typeof deployment === "object", "Vercel deployment metadata is invalid.");
  invariant(deployment.projectId === expectedProjectId, "Deployment metadata belongs to a different Vercel project.");
  invariant(deployment.target === "production", "Deployment metadata is not marked as production.");
  invariant(
    deployment.meta?.githubCommitSha === expectedSha,
    "Deployment metadata does not carry the exact expected commit SHA.",
  );
  invariant(Array.isArray(deployment.alias) && deployment.alias.length > 0, "Production aliases are not assigned yet.");
  return deployment;
}

async function readProjectConfiguration(filePath) {
  let configuration;
  try {
    configuration = JSON.parse(await readFile(filePath, "utf8"));
  } catch {
    throw new Error("Vercel project configuration could not be read.");
  }
  return configuration;
}

async function retry(label, operation) {
  let lastError;
  for (let attempt = 1; attempt <= RETRIES; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < RETRIES) await delay(RETRY_DELAY_MS);
    }
  }
  const reason = lastError instanceof Error ? lastError.message : "unknown failure";
  throw new Error(label + " did not become ready: " + reason);
}

async function request(url, init, expectedStatus) {
  let response;
  try {
    response = await fetch(url, {
      ...init,
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error("HTTP request failed.");
  }
  invariant(
    response.status === expectedStatus,
    "HTTP response had status " + response.status + "; expected " + expectedStatus + ".",
  );
  return response;
}

async function requestJson(url, init, expectedStatus) {
  const response = await request(url, init, expectedStatus);
  try {
    return await response.json();
  } catch {
    throw new Error("HTTP response was not valid JSON.");
  }
}

async function readDeployment(deploymentOrigin, expectedSha) {
  const token = process.env.VERCEL_TOKEN;
  const orgId = process.env.VERCEL_ORG_ID;
  const projectId = process.env.VERCEL_PROJECT_ID;
  invariant(token && orgId && projectId, "Required Vercel deployment context is missing.");

  const hostname = new URL(deploymentOrigin).hostname;
  const endpoint =
    "https://api.vercel.com/v13/deployments/" +
    encodeURIComponent(hostname) +
    "?teamId=" +
    encodeURIComponent(orgId);

  return retry("Vercel deployment metadata", async () => {
    let response;
    try {
      response = await fetch(endpoint, {
        headers: { authorization: "Bearer " + token },
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new Error("Vercel deployment metadata request failed.");
    }
    invariant(response.ok, "Vercel deployment metadata request was not successful.");

    let deployment;
    try {
      deployment = await response.json();
    } catch {
      throw new Error("Vercel deployment metadata was not valid JSON.");
    }
    return validateDeploymentMetadata(deployment, expectedSha, projectId);
  });
}

function aliasOrigins(deployment) {
  return [...new Set(deployment.alias)].map((alias) => {
    invariant(typeof alias === "string" && alias.length > 0, "Deployment returned an invalid production alias.");
    const parsed = new URL("https://" + alias);
    invariant(
      parsed.hostname === alias.toLowerCase() &&
        !parsed.username &&
        !parsed.password &&
        parsed.pathname === "/" &&
        !parsed.search &&
        !parsed.hash,
      "Deployment returned an invalid production alias.",
    );
    return parsed.origin;
  });
}

function comparePublicAliases(left, right) {
  const leftHost = new URL(left).hostname;
  const rightHost = new URL(right).hostname;
  const leftDefault = leftHost.endsWith(".vercel.app") ? 0 : 1;
  const rightDefault = rightHost.endsWith(".vercel.app") ? 0 : 1;
  return (
    leftDefault - rightDefault ||
    leftHost.length - rightHost.length ||
    leftHost.localeCompare(rightHost)
  );
}

export function selectPublicSmokeOrigins(kind, deployment, rawDeploymentOrigin) {
  invariant(kind === "range" || kind === "product", "Unknown deployment smoke-test kind.");
  const protectedOrigin = normalizeDeploymentUrl(rawDeploymentOrigin);
  const candidates = aliasOrigins(deployment)
    .filter((origin) => origin !== protectedOrigin)
    .sort(comparePublicAliases);

  if (kind === "range") {
    const expectedRangeOrigin = "https://" + RANGE_ALIAS;
    invariant(
      candidates.includes(expectedRangeOrigin),
      "The committed range production alias is not assigned to this deployment.",
    );
    return Object.freeze([expectedRangeOrigin]);
  }

  invariant(candidates.length > 0, "No assigned public production alias is available for product smoke tests.");
  return Object.freeze([candidates[0]]);
}

async function assertRangeAt(origin) {
  const htmlResponse = await retry("Range fixture", () => request(origin + "/", {}, 200));
  invariant(
    htmlResponse.headers.get("content-security-policy") === "default-src * 'unsafe-inline' 'unsafe-eval'",
    "Range fixture CSP header does not match the committed fixture.",
  );
  invariant(htmlResponse.headers.get("access-control-allow-origin") === "*", "Range fixture CORS origin header differs.");
  invariant(
    htmlResponse.headers.get("access-control-allow-credentials") === "true",
    "Range fixture CORS credentials header differs.",
  );
  invariant(
    htmlResponse.headers.get("set-cookie")?.includes("range_session=public-fixture"),
    "Range fixture cookie header differs.",
  );
  invariant(
    htmlResponse.headers.get("x-powered-by") === "CodeDoctorRange/1.0",
    "Range fixture disclosure header differs.",
  );

  const expectedHtml = await readFile(new URL("../../range/index.html", import.meta.url), "utf8");
  invariant(await htmlResponse.text() === expectedHtml, "Range fixture HTML body does not exactly match the commit.");

  const scriptResponse = await retry("Range fixture script", () =>
    request(origin + "/range-fixture.js", {}, 200),
  );
  const expectedScript = await readFile(new URL("../../range/range-fixture.js", import.meta.url), "utf8");
  invariant(await scriptResponse.text() === expectedScript, "Range fixture script does not exactly match the commit.");
}

function bogusArtifact() {
  return {
    manifest: {
      schemaVersion: 1,
      artifactId: "deployment-smoke-bogus",
      issuedAt: "2000-01-01T00:00:00.000Z",
      expiresAt: "2000-01-02T00:00:00.000Z",
      subject: { hostname: "bogus.invalid" },
      observation: {},
    },
    integrity: { algorithm: "SHA-256", digest: "0".repeat(64) },
    signature: { algorithm: "Ed25519", kid: "deployment-smoke-bogus", value: "AA" },
  };
}

async function assertHealth(origin, expectedSha) {
  const health = await retry("Product health", () =>
    requestJson(origin + "/api/health", {}, 200),
  );
  invariant(health?.ok === true && health.status === "healthy", "Health endpoint is not healthy.");
  invariant(
    health.deployment?.commitSha === expectedSha,
    "Health endpoint does not surface the exact deployed commit SHA.",
  );
}

async function assertProductAt(origin, expectedSha) {
  for (const path of ["/", "/check", "/verify", "/lab"]) {
    const response = await retry("Product route " + path, () => request(origin + path, {}, 200));
    invariant(
      response.headers.get("content-type")?.includes("text/html"),
      "Product route " + path + " did not return HTML.",
    );
  }
  await assertHealth(origin, expectedSha);

  const scan = await requestJson(
    origin + "/api/scan",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: "https://example.com/" }),
    },
    403,
  );
  invariant(scan?.ok === false, "Unauthorized scan did not return ok=false.");
  invariant(scan.error?.code === "TARGET_NOT_AUTHORIZED", "Unauthorized scan returned the wrong refusal code.");
  invariant(!Object.prototype.hasOwnProperty.call(scan, "run"), "Unauthorized scan created a run before authorization.");
  invariant(!objectContainsKey(scan, "claims"), "Unauthorized scan response contained claims.");

  const verification = await requestJson(
    origin + "/api/verify",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ artifact: bogusArtifact() }),
    },
    200,
  );
  validateVerificationPayload(verification);
}

async function runDeploymentSmoke(kind, rawDeploymentUrl, expectedSha) {
  invariant(SHA_PATTERN.test(expectedSha), "Smoke tests require a full lowercase 40-character expected SHA.");
  const deploymentOrigin = normalizeDeploymentUrl(rawDeploymentUrl);
  const deployment = await readDeployment(deploymentOrigin, expectedSha);
  const smokeOrigins = selectPublicSmokeOrigins(kind, deployment, deploymentOrigin);

  if (kind === "range") {
    await assertRangeAt(smokeOrigins[0]);
  } else {
    await assertProductAt(smokeOrigins[0], expectedSha);
  }

  console.log(
    "Smoke checks passed for " + kind + " on assigned public production alias " + smokeOrigins[0] + ".",
  );
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (command === "exact-sha") {
    validateExactSha(args[0], args[1], args[2], args[3]);
    return;
  }
  if (command === "deployment-url") {
    normalizeDeploymentUrl(args[0]);
    return;
  }
  if (command === "project-config") {
    const configuration = await readProjectConfiguration(args[1]);
    validateProjectConfiguration(
      configuration,
      args[0],
      process.env.VERCEL_PROJECT_ID,
      process.env.VERCEL_ORG_ID,
    );
    return;
  }
  if (command === "range" || command === "product") {
    await runDeploymentSmoke(command, args[0], args[1]);
    return;
  }
  throw new Error("Unknown production-smoke command.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    const message = error instanceof Error ? error.message : "Unknown failure.";
    console.error("::error::Production deployment verification failed: " + message);
    process.exitCode = 1;
  });
}
