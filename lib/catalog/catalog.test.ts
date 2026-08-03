import { describe, expect, it } from "vitest";
import { AUTHORIZATION_BASIS, CATALOG_V1, CATALOG_VERSION, CONSEQUENCE_ORDER } from "./index";

describe("catalog v1.0", () => {
  it("pins unique checks and includes launch response checks plus high-consequence unknowns", () => {
    expect(CATALOG_VERSION).toBe("1.0");
    expect(new Set(CATALOG_V1.map((entry) => entry.id)).size).toBe(CATALOG_V1.length);
    expect(CATALOG_V1.filter((entry) => entry.launch && entry.observableFromPassiveResponse)).toHaveLength(13);
    expect(
      CATALOG_V1.filter((entry) => !entry.observableFromPassiveResponse && entry.consequence === "CRITICAL").length,
    ).toBeGreaterThanOrEqual(4);
    expect(CATALOG_V1.every((entry) => AUTHORIZATION_BASIS.includes(entry.minimumAuthorization))).toBe(true);
  });

  it("has a stable consequence order and no commercial schema fields", () => {
    expect(CONSEQUENCE_ORDER).toEqual(["CRITICAL", "HIGH", "MODERATE", "LOW"]);
    const serializedKeys = CATALOG_V1.flatMap((entry) => Object.keys(entry)).join(" ").toLowerCase();
    for (const forbidden of ["price", "plan", "tier", "billing", "upgrade", "commercial"]) {
      expect(serializedKeys).not.toContain(forbidden);
    }
  });
});
