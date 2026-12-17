import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { VFile } from "vfile";
import { transformSync } from "../src/index.js";

/** @typedef {import('mdast').Root} Root */
/** @returns {Root} */
function root() {
  return { type: "root", children: [] };
}

const syncError = /transformSync could not complete synchronously\. Use transform instead/;

test("transformSync asynchronous completion", async function (t) {
  await t.test(
    "should throw for a resolved Promise and prevent later transformers",
    async function () {
      const tree = root();
      const file = new VFile();
      let completed = false;
      assert.throws(
        () =>
          transformSync(tree, file, [
            (node) => {
              node.children.push({ type: "thematicBreak" });
            },
            async (node, currentFile) => {
              await setImmediate();
              completed = true;
              node.children.push({ type: "paragraph", children: [] });
              currentFile.data.late = true;
            },
            () => assert.fail("late continuation"),
          ]),
        syncError,
      );
      assert.equal(completed, false);
      assert.deepEqual(tree.children, [{ type: "thematicBreak" }]);
      await setImmediate();
      assert.equal(completed, true);
      assert.equal(tree.children.length, 2);
      assert.equal(file.data.late, true);
    },
  );

  await t.test(
    "should throw for an asynchronous callback and prevent later transformers",
    async function () {
      let completed = false;
      assert.throws(
        () =>
          transformSync(root(), new VFile(), [
            (_tree, _file, next) => {
              void setImmediate().then(() => {
                completed = true;
                next(undefined, root(), new VFile());
              });
            },
            () => assert.fail("late continuation"),
          ]),
        syncError,
      );
      await setImmediate();
      assert.equal(completed, true);
    },
  );

  await t.test(
    "should not throw again when a Promise rejects after synchronous failure",
    async function () {
      let completed = false;
      assert.throws(
        () =>
          transformSync(root(), new VFile(), [
            async () => {
              await setImmediate();
              completed = true;
              throw new Error("late rejection");
            },
            () => assert.fail("continued"),
          ]),
        syncError,
      );
      await setImmediate();
      assert.equal(completed, true);
      // node:test fails the test if a late rejection escapes as unhandled.
    },
  );

  await t.test(
    "should not throw again when an async callback reports an error",
    async function () {
      let completed = false;
      assert.throws(
        () =>
          transformSync(root(), new VFile(), [
            (_tree, _file, next) => {
              // Invoke next outside a Promise so a thrown terminal error is uncaught.
              globalThis.setImmediate(() => {
                completed = true;
                next(new Error("late callback error"));
              });
            },
            () => assert.fail("continued"),
          ]),
        syncError,
      );
      await setImmediate();
      assert.equal(completed, true);
    },
  );

  await t.test(
    "should not affect another synchronous invocation after a failed one",
    async function () {
      assert.throws(() => transformSync(root(), new VFile(), [async () => {}]), syncError);
      const tree = root();
      const file = new VFile();
      const result = transformSync(tree, file, [
        (node) => {
          node.children.push({ type: "thematicBreak" });
        },
      ]);
      assert.equal(result.tree, tree);
      assert.equal(result.file, file);
      assert.equal(tree.children.length, 1);
      await setImmediate();
    },
  );
});
