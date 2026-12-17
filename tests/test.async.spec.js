import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { VFile } from "vfile";
import { transform } from "../src/index.js";

/** @typedef {import('hast').Root} Root */
/** @returns {Root} */
function root() {
  return { type: "root", children: [] };
}

test("transform asynchronous execution", async function (t) {
  await t.test("should run a mixed chain in order", async function () {
    const tree = root();
    const file = new VFile("original");
    const replacement = root();
    const replacementFile = new VFile("replacement");
    /** @type {number[]} */
    const order = [];
    const result = await transform(tree, file, [
      (node) => {
        assert.equal(node, tree);
        order.push(1);
      },
      async (node, currentFile) => {
        await setImmediate();
        assert.equal(node, tree);
        assert.equal(currentFile, file);
        order.push(2);
        return replacement;
      },
      (node, currentFile, next) => {
        assert.equal(node, replacement);
        assert.equal(currentFile, file);
        order.push(3);
        void setImmediate().then(() => {
          order.push(4);
          next(undefined, undefined, replacementFile);
        });
      },
      async (node, currentFile) => {
        assert.equal(node, replacement);
        assert.equal(currentFile, replacementFile);
        await setImmediate();
        order.push(5);
        // No replacement.
      },
      (node, currentFile) => {
        assert.equal(node, replacement);
        assert.equal(currentFile, replacementFile);
        order.push(6);
      },
    ]);
    assert.deepEqual(order, [1, 2, 3, 4, 5, 6]);
    assert.equal(result.tree, replacement);
    assert.equal(result.file, replacementFile);
  });

  await t.test(
    "should preserve a file replacement made by an asynchronous callback",
    async function () {
      const tree = root();
      const file = new VFile();
      const replacement = root();
      const replacementFile = new VFile("replacement");
      const result = await transform(tree, file, [
        (_tree, _file, next) => {
          void setImmediate().then(() => next(undefined, replacement, replacementFile));
        },
      ]);
      assert.equal(result.tree, replacement);
      assert.equal(result.file, replacementFile);
    },
  );

  await t.test("should propagate asynchronous failures", async function () {
    const error = new Error("async failure");
    /** @type {import('unified').Transformer<Root>[]} */
    const failing = [
      async () => {
        await setImmediate();
        throw error;
      },
      (_tree, _file, next) => {
        void setImmediate().then(() => next(error));
      },
    ];
    for (const transformer of failing) {
      await assert.rejects(
        transform(root(), new VFile(), [transformer, () => assert.fail("continued")]),
        (actual) => actual === error,
      );
    }
  });

  await t.test(
    "should preserve trough's handling of falsy rejection reasons",
    async function () {
      const tree = root();
      const file = new VFile();
      let continued = false;
      const result = await transform(tree, file, [
        () => Promise.reject(undefined),
        () => {
          continued = true;
        },
      ]);
      assert.equal(continued, true);
      assert.equal(result.tree, tree);
      assert.equal(result.file, file);
    },
  );

  await t.test("should not treat a defaulted third parameter as a callback", async function () {
    const tree = root();
    /** @type {import('unified').TransformCallback<Root> | undefined} */
    let callback;
    /** @type {(tree: Root, file: VFile, next?: import('unified').TransformCallback<Root>) => void} */
    const defaulted = (_tree, _file, next = undefined) => {
      callback = next;
    };
    const result = await transform(tree, new VFile(), [defaulted]);
    assert.equal(callback, undefined);
    assert.equal(result.tree, tree);
  });

  await t.test("should isolate concurrent invocations", async function () {
    const left = root();
    const right = root();
    const leftFile = new VFile("left");
    const rightFile = new VFile("right");
    /** @type {import('unified').Transformer<Root>} */
    const update = async (node, file) => {
      await setImmediate();
      node.children.push({ type: "text", value: file.toString() });
      file.data.updated = true;
    };
    const transformers = Object.freeze([update]);
    const [a, b] = await Promise.all([
      transform(left, leftFile, transformers),
      transform(right, rightFile, transformers),
    ]);
    assert.equal(a.tree, left);
    assert.equal(b.tree, right);
    assert.equal(a.file, leftFile);
    assert.equal(b.file, rightFile);
    assert.deepEqual(left.children, [{ type: "text", value: "left" }]);
    assert.deepEqual(right.children, [{ type: "text", value: "right" }]);
    assert.equal(leftFile.data.updated, true);
    assert.equal(rightFile.data.updated, true);
  });
});
