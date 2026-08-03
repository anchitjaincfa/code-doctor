import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (name === "node_modules" || name === ".next" || name === ".git") return [];
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx|js|mjs)$/.test(name) ? [path] : [];
  });
}

function importSpecifiers(path: string): readonly string[] {
  const source = readFileSync(path, "utf8");
  return [...source.matchAll(/(?:from\s+|import\s*\()\s*["']([^"']+)["']/g)].map(
    (match) => match[1],
  );
}

describe("lab module boundary", () => {
  it("is imported only by lab routes and lab tests", () => {
    const root = process.cwd();
    const violations = sourceFiles(root)
      .filter((path) => !relative(root, path).startsWith("lib/lab/"))
      .filter((path) => !relative(root, path).startsWith("app/lab/"))
      .filter((path) => readFileSync(path, "utf8").includes("@/lib/lab/"))
      .map((path) => relative(root, path));
    expect(violations).toEqual([]);
  });

  it("cannot import the inspection core", () => {
    const forbidden = [
      "@/lib/catalog",
      "@/lib/kernel",
      "@/lib/analyzer",
      "@/lib/acquisition",
      "@/lib/manifest",
    ];
    const violations = sourceFiles(join(process.cwd(), "lib/lab"))
      .filter((path) =>
        importSpecifiers(path).some((imported) =>
          forbidden.some((specifier) => imported === specifier || imported.startsWith(`${specifier}/`)),
        ),
      )
      .map((path) => relative(process.cwd(), path));
    expect(violations).toEqual([]);
  });
});
