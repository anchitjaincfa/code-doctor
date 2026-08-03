import { describe, expect, it } from "vitest";
import { canonicalize, sha256Hex } from "@/lib/manifest";

describe("restricted canonical JSON", () => {
  it("sorts object keys recursively and is deterministic", () => {
    const left = { z: [3, { b: true, a: null }], a: "value" };
    const right = { a: "value", z: [3, { a: null, b: true }] };
    const expected = '{"a":"value","z":[3,{"a":null,"b":true}]}';
    expect(canonicalize(left)).toBe(expected);
    expect(canonicalize(right)).toBe(expected);
    expect(sha256Hex(canonicalize(left))).toBe(sha256Hex(canonicalize(right)));
  });

  it.each([1.5, -0, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    "refuses non-restricted number %s",
    (value) => expect(() => canonicalize({ value })).toThrow(TypeError),
  );

  it("refuses undefined, prototypes, cycles, and lone surrogates", () => {
    expect(() => canonicalize({ value: undefined })).toThrow(TypeError);
    expect(() => canonicalize(new Date())).toThrow(TypeError);
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => canonicalize(cyclic)).toThrow(TypeError);
    expect(() => canonicalize({ value: "\ud800" })).toThrow(TypeError);
  });
});
