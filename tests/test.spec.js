import assert from "node:assert/strict";
import test from "node:test";
import { VFile } from "vfile";
import { transform, transformSync } from "../src/index.js";

/** @typedef {import('mdast').Root} Root */
/** @typedef {import('unified').Transformer<Root>} Transformer */

/** @returns {Root} */
function root() {
  return { type: "root", children: [] };
}

for (const execute of [transform, transformSync]) {
  test(execute.name, async function (t) {
    await t.test("should keep original references with no transformers", async function () {
      const tree = root();
      const file = new VFile();
      const result = await execute(tree, file, []);
      assert.equal(result.tree, tree);
      assert.equal(result.file, file);
    });

    await t.test("should mutate the supplied tree and file in order", async function () {
      const tree = root();
      const file = new VFile();
      /** @type {Transformer} */
      const first = (node, currentFile) => {
        assert.equal(node, tree);
        assert.equal(currentFile, file);
        node.children.push({ type: "thematicBreak" });
        currentFile.data.count = 1;
      };
      /** @type {Transformer} */
      const second = (node, currentFile) => {
        assert.equal(node.children.length, 1);
        assert.equal(currentFile.data.count, 1);
        currentFile.data.count = 2;
      };
      const result = await execute(tree, file, [first, second]);
      assert.equal(result.tree, tree);
      assert.equal(result.file, file);
      assert.deepEqual(file.data, { count: 2 });
    });

    await t.test(
      "should execute repeated registrations without mutating the array",
      async function () {
        const tree = root();
        const file = new VFile();
        /** @type {Transformer} */
        const append = (node) => {
          node.children.push({ type: "thematicBreak" });
        };
        const transformers = Object.freeze([append, append, append]);
        const result = await execute(tree, file, transformers);
        assert.equal(result.tree.children.length, 3);
        assert.deepEqual(transformers, [append, append, append]);
      },
    );

    await t.test(
      "should pass replacement trees and files to subsequent transformers",
      async function () {
        const tree = root();
        const file = new VFile("original");
        const firstTree = root();
        const secondTree = root();
        const firstFile = new VFile("first");
        const secondFile = new VFile("second");
        const result = await execute(tree, file, [
          () => firstTree,
          (node, currentFile, next) => {
            assert.equal(node, firstTree);
            assert.equal(currentFile, file);
            next(undefined, undefined, firstFile);
          },
          (node, currentFile, next) => {
            assert.equal(node, firstTree);
            assert.equal(currentFile, firstFile);
            next(undefined, secondTree, secondFile);
          },
          (node, currentFile) => {
            assert.equal(node, secondTree);
            assert.equal(currentFile, secondFile);
            node.children.push({ type: "thematicBreak" });
          },
          (_node, _file, next) => next(),
        ]);
        assert.equal(result.tree, secondTree);
        assert.equal(result.file, secondFile);
        assert.deepEqual(result.tree.children, [{ type: "thematicBreak" }]);
        assert.equal(tree.children.length, 0);
        assert.equal(file.value, "original");
      },
    );

    await t.test(
      "should honor synchronous callbacks and ignore repeated completions",
      async function () {
        const tree = root();
        const file = new VFile();
        const replacement = root();
        let count = 0;
        const result = await execute(tree, file, [
          (_node, _file, next) => {
            next(undefined, replacement);
            next(new Error("ignored"));
          },
          (node, currentFile) => {
            assert.equal(node, replacement);
            assert.equal(currentFile, file);
            count++;
          },
        ]);
        assert.equal(result.tree, replacement);
        assert.equal(result.file, file);
        assert.equal(count, 1);
      },
    );

    await t.test("should preserve nullish outputs as trough does", async function () {
      const tree = root();
      const file = new VFile();
      // null is accepted at runtime by trough, not as a typed transformer result.
      const returnsNull = /** @type {Transformer} */ (/** @type {unknown} */ (() => null));
      const result = await execute(tree, file, [returnsNull, () => undefined]);
      assert.equal(result.tree, tree);
      assert.equal(result.file, file);
    });

    await t.test("should propagate errors and stop subsequent transformers", async function () {
      const error = new Error("failure");
      /** @type {Transformer[]} */
      const failing = [
        () => {
          throw error;
        },
        () => error,
        (_tree, _file, next) => next(error),
      ];
      for (const transformer of failing) {
        await assert.rejects(
          async () =>
            execute(root(), new VFile(), [transformer, () => assert.fail("continued")]),
          (actual) => actual === error,
        );
      }
    });

    await t.test(
      "should reject a non-function entry before executing transformers",
      async function () {
        const invalid = /** @type {Transformer} */ (/** @type {unknown} */ (undefined));
        await assert.rejects(
          async () => execute(root(), new VFile(), [() => assert.fail("executed"), invalid]),
          TypeError,
        );
      },
    );

    await t.test(
      "should keep each invocation independent, including reentry",
      async function () {
        const tree = root();
        const inner = root();
        const file = new VFile();
        const innerFile = new VFile();
        const result = await execute(tree, file, [
          () => {
            const nested = transformSync(inner, innerFile, [
              (node) => {
                node.children.push({ type: "thematicBreak" });
              },
            ]);
            assert.equal(nested.tree, inner);
            assert.equal(nested.file, innerFile);
          },
          (node) => {
            node.children.push({ type: "paragraph", children: [] });
          },
        ]);
        assert.equal(result.tree, tree);
        assert.deepEqual(tree.children, [{ type: "paragraph", children: [] }]);
        assert.deepEqual(inner.children, [{ type: "thematicBreak" }]);
      },
    );
  });
}
