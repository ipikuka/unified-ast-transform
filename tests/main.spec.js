import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

test("unified-ast-transform", async function (t) {
  await t.test("should expose two public APIs", async function () {
    assert.deepEqual(Object.keys(await import("../src/index.js")).sort(), [
      "transform",
      "transformSync",
    ]);
  });

  await t.test("should only import trough at runtime", function () {
    const source = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
    const imports = [...source.matchAll(/^import\s+.*?from\s+["']([^"']+)["']/gm)];
    assert.deepEqual(
      imports.map((match) => match[1]),
      ["trough"],
    );
    assert.doesNotMatch(source, /\b(?:import|require)\s*\(/);
  });
});
