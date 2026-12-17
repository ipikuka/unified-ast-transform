import assert from "node:assert/strict";
import test from "node:test";
import { fromMarkdown } from "mdast-util-from-markdown";
import { fromHtml } from "hast-util-from-html";
import { VFile } from "vfile";
import remarkFlexibleToc from "remark-flexible-toc";
import rehypeFlexibleSlug from "rehype-flexible-slug";
import { transform, transformSync } from "../src/index.js";

test("initialized Unified transformers", async function (t) {
  await t.test("should execute remark-flexible-toc without a processor", async function () {
    const tree = fromMarkdown("# Article\n\n## Introduction\n\n## End");
    const file = new VFile();
    // This attacher is known not to use processor context.
    const initialize = /** @type {OmitThisParameter<typeof remarkFlexibleToc>} */ (
      remarkFlexibleToc
    );
    const toc = initialize({ prefix: "chapter-" });
    assert.ok(typeof toc === "function");
    const result = await transform(tree, file, [toc]);
    assert.equal(result.tree, tree);
    assert.equal(result.file, file);
    const items = /** @type {import('remark-flexible-toc').TocItem[]} */ (file.data.toc);
    assert.deepEqual(
      items.map((item) => item.href),
      ["#chapter-introduction", "#chapter-end"],
    );
  });

  await t.test("should execute rehype-flexible-slug without a processor", function () {
    const tree = fromHtml("<h1>Article</h1><h2>Introduction</h2><h2>End</h2>", {
      fragment: true,
    });
    const file = new VFile();
    const initialize = /** @type {OmitThisParameter<typeof rehypeFlexibleSlug>} */ (
      rehypeFlexibleSlug
    );
    const slug = initialize({ prefix: "chapter-" });
    assert.ok(typeof slug === "function");
    const result = transformSync(tree, file, [slug]);
    assert.equal(result.tree, tree);
    assert.equal(result.file, file);
    assert.deepEqual(
      tree.children.map((node) => node.type === "element" && node.properties.id),
      ["chapter-article", "chapter-introduction", "chapter-end"],
    );
  });
});
