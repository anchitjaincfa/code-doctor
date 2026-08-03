import { describe, expect, it } from "vitest";
import type { CatalogCheckId } from "../catalog";
import { analyzeHttpObservation, type HttpObservationInput } from "./index";

const observedAt = "2026-08-03T03:00:00.000Z";
const awsSecret = "AKIAABCDEFGHIJKLMNOP";

const passiveCheckIds = [
  "TLS_TRANSPORT",
  "HTTP_UPGRADE",
  "HSTS",
  "CSP",
  "CLICKJACKING",
  "X_CONTENT_TYPE_OPTIONS",
  "REFERRER_POLICY",
  "PERMISSIONS_POLICY",
  "CORS",
  "COOKIE_ATTRIBUTES",
  "SERVER_DISCLOSURE",
  "INLINE_HYDRATION",
  "SOURCE_MAP_REFERENCE",
] as const;
type PassiveCheckId = (typeof passiveCheckIds)[number];

const base: HttpObservationInput = {
  initialUrl: "https://example.com/",
  finalUrl: "https://example.com/",
  headers: {},
  html: "<html><body>hello</body></html>",
  bodyAvailable: true,
  observationComplete: true,
  observedAt,
};

function withFixture(fixture: Partial<HttpObservationInput>): HttpObservationInput {
  return { ...base, ...fixture, headers: fixture.headers ?? base.headers };
}

function outcome(checkId: CatalogCheckId, fixture: Partial<HttpObservationInput>) {
  return analyzeHttpObservation(withFixture(fixture)).observations.find((item) => item.checkId === checkId);
}

const positiveFixtures: Readonly<Record<PassiveCheckId, Partial<HttpObservationInput>>> = {
  TLS_TRANSPORT: { initialUrl: "http://example.com/", finalUrl: "http://example.com/" },
  HTTP_UPGRADE: { initialUrl: "http://example.com/", finalUrl: "http://example.com/" },
  HSTS: {},
  CSP: {},
  CLICKJACKING: {},
  X_CONTENT_TYPE_OPTIONS: {},
  REFERRER_POLICY: {},
  PERMISSIONS_POLICY: {},
  CORS: { headers: { "access-control-allow-origin": "*", "access-control-allow-credentials": "true" } },
  COOKIE_ATTRIBUTES: { headers: { "set-cookie": "session=value; Path=/" } },
  SERVER_DISCLOSURE: { headers: { server: "example-server" } },
  INLINE_HYDRATION: { html: `<script>window.key="${awsSecret}"</script>` },
  SOURCE_MAP_REFERENCE: { html: "<script>//# sourceMappingURL=app.js.map</script>" },
};

const negativeFixtures: typeof positiveFixtures = {
  TLS_TRANSPORT: {},
  HTTP_UPGRADE: { initialUrl: "http://example.com/", finalUrl: "https://example.com/" },
  HSTS: { headers: { "strict-transport-security": "max-age=31536000" } },
  CSP: { headers: { "content-security-policy": "default-src 'self'" } },
  CLICKJACKING: { headers: { "x-frame-options": "DENY" } },
  X_CONTENT_TYPE_OPTIONS: { headers: { "x-content-type-options": "nosniff" } },
  REFERRER_POLICY: { headers: { "referrer-policy": "no-referrer" } },
  PERMISSIONS_POLICY: { headers: { "permissions-policy": "camera=(), microphone=()" } },
  CORS: { headers: { "access-control-allow-origin": "https://example.org" } },
  COOKIE_ATTRIBUTES: { headers: { "set-cookie": "session=value; Secure; HttpOnly; SameSite=Lax" } },
  SERVER_DISCLOSURE: {},
  INLINE_HYDRATION: { html: "<script>window.publicName='demo'</script>" },
  SOURCE_MAP_REFERENCE: { html: "<script src='app.js'></script>" },
};

describe("bounded HTTP analyzer", () => {
  it.each(passiveCheckIds)(
    "%s has positive, negative, and inconclusive fixtures",
    (checkId) => {
      expect(outcome(checkId, positiveFixtures[checkId])?.outcome).toBe("CONDITION_OBSERVED");
      expect(outcome(checkId, negativeFixtures[checkId])?.outcome).not.toBe("CONDITION_OBSERVED");
      expect(outcome(checkId, { observationComplete: false })?.outcome).toBe("INCONCLUSIVE");
    },
  );

  it("emits unknown catalog areas instead of dropping them from coverage", () => {
    const observations = analyzeHttpObservation(base).observations;
    expect(observations.find((item) => item.checkId === "DATABASE_ROW_POLICIES")).toMatchObject({
      outcome: "UNVERIFIABLE_WITHOUT",
    });
    expect(observations).toHaveLength(22);
  });

  it.each([
    { html: "x".repeat(512 * 1024 + 1) },
    { truncated: true },
  ])("bounds incomplete input without producing negative observations", (fixture) => {
    const result = analyzeHttpObservation(withFixture(fixture));
    expect(result.observations.filter((item) => item.outcome === "CONDITION_NOT_OBSERVED")).toHaveLength(0);
    expect(result.observations.find((item) => item.checkId === "INLINE_HYDRATION")?.outcome).toBe("INCONCLUSIVE");
  });

  it("redacts high-confidence values and never emits the raw match", () => {
    const result = analyzeHttpObservation(withFixture({ html: `<script>const token="${awsSecret}"</script>` }));
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain(awsSecret);
    const inline = result.observations.find((item) => item.checkId === "INLINE_HYDRATION");
    expect(inline).toMatchObject({ outcome: "CONDITION_OBSERVED", classification: "CONFIRMED" });
    expect(serialized).toMatch(/sha256:/);
  });
});

function jwt(role: string): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "none" })}.${part({ role })}.signature`;
}

describe("Supabase JWT roles", () => {
  it.each([
    ["anon", "EXPECTED_PUBLIC"],
    ["service_role", "CONFIRMED"],
  ] as const)("maps %s to %s", (role, classification) => {
    const token = jwt(role);
    const result = analyzeHttpObservation(withFixture({
      html: `<script>window.config={"SUPABASE_ANON_KEY":"${token}"}</script>`,
    }));
    const inline = result.observations.find((item) => item.checkId === "INLINE_HYDRATION");
    expect(inline).toMatchObject({ outcome: "CONDITION_OBSERVED", classification });
    expect(JSON.stringify(result)).not.toContain(token);
  });

  it("keeps an undecodable Supabase-shaped value indicated and an absent value negative", () => {
    const undecodable = "not.a.decodable.supabase.token.value";
    expect(
      outcome("INLINE_HYDRATION", {
        html: `<script>window.config={"SUPABASE_ANON_KEY":"${undecodable}"}</script>`,
      }),
    ).toMatchObject({ outcome: "CONDITION_OBSERVED", classification: "INDICATED" });
    expect(JSON.stringify(analyzeHttpObservation(withFixture({
      html: `<script>window.config={"SUPABASE_ANON_KEY":"${undecodable}"}</script>`,
    })))).not.toContain(undecodable);
    expect(outcome("INLINE_HYDRATION", { html: "<script>window.config={}</script>" })).toMatchObject({
      outcome: "CONDITION_NOT_OBSERVED",
    });
  });
});
