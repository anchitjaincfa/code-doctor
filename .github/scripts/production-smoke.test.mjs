import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  normalizeDeploymentUrl,
  objectContainsKey,
  selectPublicSmokeOrigins,
  validateDeploymentMetadata,
  validateExactSha,
  validateProjectConfiguration,
  validateVerificationPayload,
} from "./production-smoke.mjs";

const SHA = "a".repeat(40);

describe("production deployment contract", () => {
  it("requires explicit confirmation and one exact SHA across dispatch and checkout", () => {
    expect(() => validateExactSha(SHA, SHA, SHA, "true")).not.toThrow();
    expect(() => validateExactSha("abc", "abc", "abc", "true")).toThrow();
    expect(() => validateExactSha(SHA, "b".repeat(40), SHA, "true")).toThrow();
    expect(() => validateExactSha(SHA, SHA, "b".repeat(40), "true")).toThrow();
    expect(() => validateExactSha(SHA, SHA, SHA, "false")).toThrow();
  });

  it("accepts only HTTPS Vercel deployment origins", () => {
    expect(normalizeDeploymentUrl("https://code-doctor-abc.vercel.app\n")).toBe(
      "https://code-doctor-abc.vercel.app",
    );
    expect(() => normalizeDeploymentUrl("http://code-doctor-abc.vercel.app")).toThrow();
    expect(() => normalizeDeploymentUrl("https://example.com")).toThrow();
    expect(() => normalizeDeploymentUrl("https://code-doctor-abc.vercel.app/path")).toThrow();
  });

  it("prevents project cross-wiring and enforces the range root", () => {
    const range = {
      projectId: "range-project",
      orgId: "org",
      settings: { rootDirectory: "range/" },
    };
    const product = {
      projectId: "product-project",
      orgId: "org",
      settings: { rootDirectory: null },
    };
    expect(() => validateProjectConfiguration(range, "range", "range-project", "org")).not.toThrow();
    expect(() => validateProjectConfiguration(product, "product", "product-project", "org")).not.toThrow();
    expect(() => validateProjectConfiguration(range, "range", "product-project", "org")).toThrow();
    expect(() =>
      validateProjectConfiguration(
        { ...range, settings: { rootDirectory: null } },
        "range",
        "range-project",
        "org",
      ),
    ).toThrow();
  });

  it("keeps immutable deployment metadata bound to project, production, SHA, and aliases", () => {
    const deployment = {
      projectId: "product-project",
      target: "production",
      meta: { githubCommitSha: SHA },
      alias: ["code-doctor.vercel.app"],
    };
    expect(validateDeploymentMetadata(deployment, SHA, "product-project")).toBe(deployment);
    expect(() => validateDeploymentMetadata(deployment, SHA, "other-project")).toThrow();
    expect(() => validateDeploymentMetadata({ ...deployment, target: "preview" }, SHA, "product-project")).toThrow();
    expect(() =>
      validateDeploymentMetadata(
        { ...deployment, meta: { githubCommitSha: "b".repeat(40) } },
        SHA,
        "product-project",
      ),
    ).toThrow();
    expect(() =>
      validateDeploymentMetadata({ ...deployment, alias: [] }, SHA, "product-project"),
    ).toThrow();
  });

  it("never selects the protected raw deployment hostname for HTTP smoke", () => {
    const raw = "https://code-doctor-abc-team.vercel.app";
    const deployment = {
      alias: [
        "z-product.example.com",
        "code-doctor-abc-team.vercel.app",
        "code-doctor.vercel.app",
        "a-product.example.com",
      ],
    };
    expect(selectPublicSmokeOrigins("product", deployment, raw)).toEqual([
      "https://code-doctor.vercel.app",
    ]);
    expect(selectPublicSmokeOrigins("product", { ...deployment, alias: [...deployment.alias].reverse() }, raw)).toEqual([
      "https://code-doctor.vercel.app",
    ]);
    expect(() =>
      selectPublicSmokeOrigins(
        "product",
        { alias: ["code-doctor-abc-team.vercel.app"] },
        raw,
      ),
    ).toThrow();
  });

  it("requires and selects only the committed public range alias", () => {
    const raw = "https://code-doctor-range-abc-team.vercel.app";
    expect(
      selectPublicSmokeOrigins(
        "range",
        {
          alias: [
            "range.example.com",
            "code-doctor-range-abc-team.vercel.app",
            "code-doctor-range.vercel.app",
          ],
        },
        raw,
      ),
    ).toEqual(["https://code-doctor-range.vercel.app"]);
    expect(() =>
      selectPublicSmokeOrigins(
        "range",
        { alias: ["range.example.com", "code-doctor-range-abc-team.vercel.app"] },
        raw,
      ),
    ).toThrow();
  });

  it("detects claims at any depth in a refusal response", () => {
    expect(objectContainsKey({ ok: false, error: { code: "TARGET_NOT_AUTHORIZED" } }, "claims")).toBe(false);
    expect(objectContainsKey({ ok: false, result: { claims: [] } }, "claims")).toBe(true);
  });

  it("requires all four independent verification dimensions", () => {
    const verdict = { status: "FAIL", reason: "Bogus artifact." };
    const valid = {
      ok: true,
      verification: {
        integrity: verdict,
        signatureAndKey: verdict,
        freshness: verdict,
        subjectAuthorization: verdict,
      },
    };
    expect(() => validateVerificationPayload(valid)).not.toThrow();
    expect(() =>
      validateVerificationPayload({
        ...valid,
        verification: { ...valid.verification, subjectAuthorization: undefined },
      }),
    ).toThrow();
  });

  it("keeps the workflow manual-only and pins the required deployment commands and secrets", async () => {
    const workflow = await readFile(".github/workflows/deploy-production.yml", "utf8");
    expect(workflow).toContain("workflow_dispatch:");
    expect(workflow).not.toMatch(/^\s{2}(push|pull_request|schedule):/m);
    expect(workflow).toContain("permissions:\n  contents: read");
    expect(workflow).toContain("cancel-in-progress: false");
    expect(workflow).toContain("vercel@54.2.0 pull");
    expect(workflow).toContain("vercel@54.2.0 build --prod");
    expect(workflow).toContain("vercel@54.2.0 deploy --prebuilt --prod");
    expect(workflow).toContain("project-config range .vercel/project.json");
    for (const secret of [
      "VERCEL_TOKEN",
      "VERCEL_ORG_ID",
      "VERCEL_PRODUCT_PROJECT_ID",
      "VERCEL_RANGE_PROJECT_ID",
    ]) {
      expect(workflow).toContain("secrets." + secret);
    }
  });

  it("exposes a non-sensitive deployment commit marker from Vercel runtime environment", async () => {
    const healthRoute = await readFile("app/api/health/route.ts", "utf8");
    expect(healthRoute).toContain("CODE_DOCTOR_DEPLOYMENT_SHA");
    expect(healthRoute).toContain("VERCEL_GIT_COMMIT_SHA");
    expect(healthRoute).toContain("commitSha");
  });
});
