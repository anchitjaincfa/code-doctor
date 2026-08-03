import { createHash } from "node:crypto";

export type JcsValue =
  | null
  | boolean
  | string
  | number
  | readonly JcsValue[]
  | { readonly [key: string]: JcsValue };

function assertUnicodeScalarString(value: string): void {
  for (let index = 0; index < value.length; index += 1) {
    const unit = value.charCodeAt(index);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) throw new TypeError("Lone UTF-16 surrogate is not canonicalizable.");
      index += 1;
    } else if (unit >= 0xdc00 && unit <= 0xdfff) {
      throw new TypeError("Lone UTF-16 surrogate is not canonicalizable.");
    }
  }
}

function render(value: unknown, ancestors: Set<object>): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "string") {
    assertUnicodeScalarString(value);
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value) || Object.is(value, -0)) {
      throw new TypeError("Restricted JCS accepts safe integers only; floats, exponents, and negative zero are refused.");
    }
    return String(value);
  }
  if (typeof value !== "object") {
    throw new TypeError("Restricted JCS accepts only null, booleans, strings, safe integers, arrays, and objects.");
  }
  if (ancestors.has(value)) throw new TypeError("Cyclic values are not canonicalizable.");
  ancestors.add(value);

  try {
    if (Array.isArray(value)) {
      return `[${value.map((item) => render(item, ancestors)).join(",")}]`;
    }
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError("Only plain objects are canonicalizable.");
    }
    const object = value as Record<string, unknown>;
    const keys = Object.keys(object).sort();
    const fields = keys.map((key) => {
      assertUnicodeScalarString(key);
      return `${JSON.stringify(key)}:${render(object[key], ancestors)}`;
    });
    return `{${fields.join(",")}}`;
  } finally {
    ancestors.delete(value);
  }
}

export function canonicalize(value: unknown): string {
  return render(value, new Set());
}

export function sha256Hex(value: string | Uint8Array): string {
  return createHash("sha256").update(value).digest("hex");
}
