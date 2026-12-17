import { expectError, expectType } from "tsd";
import type { Node } from "unist";
import type { Root as MdastRoot } from "mdast";
import type { Root as HastRoot } from "hast";
import type { Transformer, TransformCallback, Plugin } from "unified";
import type { VFile } from "vfile";
import remarkFlexibleToc from "remark-flexible-toc";
import rehypeFlexibleSlug from "rehype-flexible-slug";
import { transform, transformSync } from "unified-ast-transform";
import type { TransformResult } from "unified-ast-transform";

declare const mdast: MdastRoot;
declare const hast: HastRoot;
declare const file: VFile;
declare const mdastTransformer: Transformer<MdastRoot>;
declare const hastTransformer: Transformer<HastRoot>;
declare const toHast: Transformer<MdastRoot, HastRoot>;
declare const toMdast: Transformer<HastRoot, MdastRoot>;
declare const broadInput: (tree: Node, file: VFile) => void;
declare const broadOutput: Transformer<Node>;
declare const attach: Plugin<[], MdastRoot>;
declare const chain: readonly Transformer<MdastRoot>[];

expectType<Promise<TransformResult<MdastRoot>>>(transform(mdast, file, chain));
expectType<TransformResult<MdastRoot>>(transformSync(mdast, file, chain));
expectType<Promise<TransformResult<HastRoot>>>(transform(hast, file, [hastTransformer]));
expectType<TransformResult<HastRoot>>(transformSync(hast, file, [hastTransformer]));
expectType<MdastRoot>(transformSync(mdast, file, []).tree);
expectType<VFile>(transformSync(mdast, file, []).file);

for (const execute of [transform, transformSync]) {
  execute(mdast, file, [mdastTransformer, broadInput]);
  execute(mdast, file, [
    (tree, currentFile, next) => {
      expectType<MdastRoot>(tree);
      expectType<VFile>(currentFile);
      expectType<TransformCallback<MdastRoot>>(next);
      next(undefined, tree, currentFile);
    },
    async (tree) => tree,
    () => undefined,
    () => new Error("failure"),
  ]);

  expectError(execute(mdast, file, [hastTransformer]));
  expectError(execute(hast, file, [mdastTransformer]));
  expectError(execute(mdast, file, [mdastTransformer, hastTransformer]));
  expectError(execute(mdast, file, [toHast]));
  expectError(execute(hast, file, [toMdast]));
  expectError(execute(mdast, file, [() => hast]));
  expectError(execute(mdast, file, [async () => hast]));
  expectError(execute(mdast, file, [(_tree, _file, next) => next(undefined, hast)]));
  expectError(execute(mdast, file, [(_tree, _file, next) => next(null)]));
  expectError(execute(mdast, file, [(_tree, _file, next) => next(undefined, undefined, {})]));
  expectError(execute(mdast, file, [broadOutput]));
  expectError(execute(mdast, file, [attach]));
  expectError(execute(mdast, file, [undefined]));
  expectError(execute(mdast, "file", chain));
  expectError(execute(mdast, file, chain, {}));

  const initRemark: OmitThisParameter<typeof remarkFlexibleToc> = remarkFlexibleToc;
  const initRehype: OmitThisParameter<typeof rehypeFlexibleSlug> = rehypeFlexibleSlug;
  const toc = initRemark();
  const slug = initRehype();
  if (typeof toc === "function" && typeof slug === "function") {
    execute(mdast, file, [toc]);
    execute(hast, file, [slug]);
    expectError(execute(mdast, file, [slug]));
    expectError(execute(hast, file, [toc]));
  }
}
