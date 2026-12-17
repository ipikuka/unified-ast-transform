# unified-ast-transform

**A robust Next.js newsletter `Next.js Weekly` is sponsoring me** 💖
[![NextjsWeekly banner](./assets/next-js-weekly.png)](https://nextjsweekly.com/)


A warm thanks 🙌 to [@ErfanEbrahimnia](https://github.com/ErfanEbrahimnia), [@avitorio](https://github.com/avitorio), [@recepkyk](https://github.com/recepkyk), and [@LSeaburg](https://github.com/LSeaburg) for the [support](https://github.com/sponsors/ipikuka) 💖

---

[![npm version][badge-npm-version]][url-npm-package]
[![npm downloads][badge-npm-download]][url-npm-package]
[![publish to npm][badge-publish-to-npm]][url-publish-github-actions]
[![code-coverage][badge-codecov]][url-codecov]
[![type-coverage][badge-type-coverage]][url-github-package]
[![typescript][badge-typescript]][url-typescript]
[![license][badge-license]][url-license]

**`unified-ast-transform`** is a utility to transform syntax trees with [Unified][unified]-compatible transformers, without a processor.

**Transformers, not plugins. No processor required.**

## When should I use this?

You may need to use **`unified-ast-transform`** when you already have a syntax tree and want to run a sequence of transformers on it, for example to analyze markdown or HTML content, generate metadata, or normalize an AST before importing it into an editor.

The utility uses [trough][trough], the same transformer execution engine used by Unified, and works with mdast, hast and other unist-based syntax trees.

Unlike a Unified processor, this utility only executes initialized transformers. It does not parse or serialize content, initialize plugins, or provide processor context.

## Install

This package is [ESM only][esm]. In Node.js (version 20+), install with [npm][]:

```sh
npm install unified-ast-transform vfile
```

Install `vfile` directly if your application creates VFile instances. If you already have a VFile from another utility, pass it in directly.

In Deno with [`esm.sh`][esmsh]:

```js
import {transform, transformSync} from 'https://esm.sh/unified-ast-transform'
```

In browsers with [`esm.sh`][esmsh]:

```html
<script type="module">
  import {transform, transformSync} from 'https://esm.sh/unified-ast-transform?bundle'
</script>
```

## Use

The examples use [mdast-util-from-markdown](https://github.com/syntax-tree/mdast-util-from-markdown) and [hast-util-from-html](https://github.com/syntax-tree/hast-util-from-html) to create syntax trees. Install them separately if needed; the utility itself does not parse content.

### Asynchronous transformation

```js
import {fromMarkdown} from 'mdast-util-from-markdown'
import {VFile} from 'vfile'
import {transform} from 'unified-ast-transform'

const tree = fromMarkdown('# Article')
const file = new VFile()

const result = await transform(tree, file, [
  (tree, file) => {
    file.data.nodeCount = tree.children.length
  },
  async (tree, file) => {
    await Promise.resolve()
    file.data.analyzed = true
  }
])

console.log(result.file.data)
```

Yields:

```js
{nodeCount: 1, analyzed: true}
```

### Synchronous transformation

```js
import {fromHtml} from 'hast-util-from-html'
import {VFile} from 'vfile'
import {transformSync} from 'unified-ast-transform'

const tree = fromHtml('<h2>Introduction</h2>', {fragment: true})
const file = new VFile()

const result = transformSync(tree, file, [
  (tree) => {
    for (const node of tree.children) {
      if (node.type === 'element' && node.tagName === 'h2') {
        node.properties.id = 'introduction'
      }
    }
  }
])

console.log(result.tree.children[0].properties.id)
```

Yields:

```text
introduction
```

### With remark and rehype transformers

Many remark and rehype plugins do not require processor context when they are initialized. For example, [remark-flexible-toc](https://github.com/ipikuka/remark-flexible-toc) and [rehype-flexible-slug](https://github.com/ipikuka/rehype-flexible-slug) can be used directly:

```js
import {fromMarkdown} from 'mdast-util-from-markdown'
import {VFile} from 'vfile'
import remarkFlexibleToc from 'remark-flexible-toc'
import {transformSync} from 'unified-ast-transform'

const tree = fromMarkdown('# Article\n\n## Introduction')
const file = new VFile()
const toc = remarkFlexibleToc()

const result = transformSync(tree, file, [toc])

console.log(result.file.data.toc[0].href)
```

Yields:

```text
#introduction
```

```js
import {fromHtml} from 'hast-util-from-html'
import {VFile} from 'vfile'
import rehypeFlexibleSlug from 'rehype-flexible-slug'
import {transformSync} from 'unified-ast-transform'

const tree = fromHtml('<h2>Introduction</h2>', {fragment: true})
const file = new VFile()
const slug = rehypeFlexibleSlug()

const result = transformSync(tree, file, [slug])

console.log(result.tree.children[0].properties.id)
```

Yields:

```text
introduction
```

Pass the **returned transformer**, not the plugin itself. Some plugins need a processor's `this` context during initialization. The caller must initialize those plugins with an appropriate context, or use them with Unified instead. Transformers that already captured the required context in a closure can be used normally.

In TypeScript, a plugin declared with Unified's `Plugin` type has a processor `this` parameter and may return no transformer. If you know that a particular plugin does not use processor context, you can remove the declared `this` requirement for initialization and narrow the returned value:

```ts
import remarkFlexibleToc from 'remark-flexible-toc'

const initialize: OmitThisParameter<typeof remarkFlexibleToc> = remarkFlexibleToc
const toc = initialize()

if (typeof toc !== 'function') {
  throw new Error('Expected a transformer')
}

// toc can now be used as a transformer.
```

Do not use this approach for a plugin that actually requires processor context.

## API

This package exports the identifiers [**`transform`**][api-transform] and [**`transformSync`**][api-transformSync]. There is no default export.

### `transform`

**`transform(tree, file, transformers)`**

Executes the provided transformers sequentially and returns the resulting tree and file. Supports synchronous, Promise-based and callback-based transformers.

###### Parameters

*   `tree` ([`Node`][node])
    — original syntax tree
*   `file` ([`VFile`][vfile])
    — existing file
*   `transformers` (`readonly Transformer<NoInfer<T>, NoInfer<T>>[]`)
    — initialized transformers of the same AST type, in execution order

###### Returns

A Promise of a `TransformResult<T>` containing the transformed tree and resulting VFile.

### `transformSync`

**`transformSync(tree, file, transformers)`**

Executes the provided transformers sequentially. Throws an error if the pipeline cannot complete synchronously.

###### Parameters

Same as [`transform`][api-transform].

###### Returns

A `TransformResult<T>` containing the transformed tree and resulting VFile.

### `TransformResult`

```ts
type TransformResult<T extends Node> = {
  tree: T
  file: VFile
}
```

The output tree has the same AST type as the input tree. The original tree and VFile are returned by reference if no replacements are provided.

### Transformer contract

Transformers follow Unified's [`Transformer`][transformer] and `TransformCallback` contracts. Each transformer receives the current tree and file.

*   Return a tree (or a Promise resolving to a tree) to replace the current tree.
*   Return nothing (or a Promise resolving to nothing) to preserve the current tree and file.
*   Use the third callback argument to replace the tree, the file, or both; omit an argument to preserve its current value.

For example, to replace only the file:

```js
import {VFile} from 'vfile'
import {transform} from 'unified-ast-transform'

const result = await transform(tree, file, [
  (tree, file, next) => {
    const replacement = new VFile(file.value)
    next(undefined, undefined, replacement)
  }
])
```

Here `result.file` is the replacement VFile. Replacing a file does not automatically copy the original file's data, messages or other properties.

Returning an object containing both tree and file from an individual transformer is not supported. Only the utility itself returns that result object.

## Differences from Unified

Compare with Unified's run phase (`processor.run` and `processor.runSync`).

| Feature | Unified | unified-ast-transform |
| ------- | ------- | --------------------- |
| Input | AST and VFile-compatible input (file optional) | Existing AST and VFile (both required) |
| Transformer execution engine | trough | trough |
| Plugin registration | Yes | No |
| Plugin initialization | Yes | No |
| Processor | Yes | No |
| Processor context | Yes | No |
| Processor settings | Yes | No |
| Presets | Yes | No |
| Plugin deduplication | Yes | No; repeated transformer entries run repeatedly |
| Plugin options merging | Yes | No |
| AST type conversion | Supported | Not supported by the type contract |
| Synchronous transformers | Yes | Yes |
| Asynchronous transformers | Yes | Yes, with `transform` |
| Callback-based transformers | Yes | Yes |
| Async Promise result | AST (callback API also exposes VFile) | AST and VFile |
| Sync result | AST | AST and VFile |
| Parsing | Yes, with a parser | No |
| Serialization | Yes, with a compiler | No |

This utility is not a replacement for Unified. Use Unified when you need plugin initialization, processor configuration, parsing, serialization, or a pipeline that changes AST types.

## Notes

The utility does not clone either input. Transformers may mutate the tree and file, and those mutations are visible to subsequent transformers and the caller. Replacements become the inputs to the next transformer. Repeated entries execute repeatedly; the transformer array is not changed. An empty array returns the original references.

Unknown metadata, positions and the contents of a VFile are the responsibility of the caller and transformers. No AST schema validation or AST conversion is performed. Pass valid existing unist nodes and VFile instances.

### Errors

A synchronous thrown or returned Error, a Promise rejected with an Error, or a callback reporting an Error stops the pipeline. `transform` rejects and `transformSync` throws for synchronous failures. Neither function rolls back prior mutations.

### Synchronous execution

Return-based synchronous transformers and callbacks that finish synchronously work with `transformSync`. A Promise or a callback that completes later (asynchronous completion) causes a synchronous execution error, even when the Promise is already resolved.

The already-started transformer cannot be cancelled. Its work and mutations may continue after the error. Subsequent transformers are not started, and a late terminal error reported through the supported transformer contract does not throw again. Errors thrown independently outside the transformer contract are not intercepted. Use `transform` when asynchronous work is needed.

### trough compatibility

Original transformer function arity is preserved. As in trough, callback-based transformers must declare a third required positional parameter and call it to complete. A defaulted third parameter or rest-only callback is not detected using ordinary JavaScript function arity. Do not combine callback and Promise conventions. Only the first callback completion is used.

Trough treats null and undefined outputs as omitted at runtime and uses truthy errors to signal failure. Falsy thrown/rejected reasons may therefore be treated as success. Use actual Error objects and the Unified transformer contract. This utility does not normalize those upstream behaviors.

## Types

This package is fully typed with TypeScript (using JSDoc). It exports the type `TransformResult` and uses Unified's existing transformer types, VFile and unist type definitions.

The initial tree determines the inferred AST type; `NoInfer<T>` prevents transformer arguments from widening it. All transformers must accept that type and preserve it. For example, an mdast-to-hast conversion is not a supported transformer in an mdast chain. Use a properly typed mdast or hast Root rather than an overly broad Node/union or an overly narrow literal. The guarantee is structural and compile-time, not a runtime AST-family check. TypeScript 5.4 or later is required for the built-in `NoInfer` utility.

The package has one executable dependency, trough. Unified, VFile and @types/unist are install dependencies for public type resolution; **the implementation does not import or execute Unified or VFile at runtime**. A processor is never created.

## Compatibility

This package is ESM-only and browser-compatible. The implementation and trough do not use Node.js built-in modules. Transformer-specific dependencies and behavior must themselves be compatible with the target environment.

To run the browser smoke test locally, build the package, serve the repository root over HTTP (for example, `python3 -m http.server 8000`), and open `http://localhost:8000/tests/browser.html`. The test uses native ES modules and the browser implementations of VFile's platform helpers.

## Related

*   [unified][unified]
*   [trough][trough]
*   [mdast-util-compose](https://github.com/ipikuka/mdast-util-compose)
*   [hast-util-compose](https://github.com/ipikuka/hast-util-compose)
*   [remark-flexible-toc](https://github.com/ipikuka/remark-flexible-toc)
*   [rehype-flexible-slug](https://github.com/ipikuka/rehype-flexible-slug)

### Support My Work ([become a sponsor](https://github.com/sponsors/ipikuka) 🚀)

If you find **`unified-ast-transform`** or any of my projects is useful and helpful, please consider supporting my work. Your sponsorship means a lot to me and keeps these projects alive and updated! 💖

My sponsors are going to be featured at the very top of the page and proudly displayed on my [Sponsor Wall](https://github.com/sponsors/ipikuka).

Thank you for supporting open source! 🙌

### My Remark Plugins

- [`remark-flexible-code-titles`](https://www.npmjs.com/package/remark-flexible-code-titles)
  – Remark plugin to add titles or/and containers for the code blocks with customizable properties
- [`remark-flexible-containers`](https://www.npmjs.com/package/remark-flexible-containers)
  – Remark plugin to add custom containers with customizable properties in markdown
- [`remark-ins`](https://www.npmjs.com/package/remark-ins)
  – Remark plugin to add `ins` element in markdown
- [`remark-flexible-paragraphs`](https://www.npmjs.com/package/remark-flexible-paragraphs)
  – Remark plugin to add custom paragraphs with customizable properties in markdown
- [`remark-flexible-markers`](https://www.npmjs.com/package/remark-flexible-markers)
  – Remark plugin to add custom `mark` element with customizable properties in markdown
- [`remark-flexible-toc`](https://www.npmjs.com/package/remark-flexible-toc)
  – Remark plugin to expose the table of contents via `vfile.data` or via an option reference
- [`remark-mdx-remove-esm`](https://www.npmjs.com/package/remark-mdx-remove-esm)
  – Remark plugin to remove import and/or export statements (mdxjsEsm)
- [`remark-mdx-remove-expressions`](https://www.npmjs.com/package/remark-mdx-remove-expressions)
  – Remark plugin to remove MDX expressions within curlybraces {} in MDX content
- [`remark-underline-u`](https://www.npmjs.com/package/remark-underline-u)
  – Remark plugin to add `u` element in markdown

### My Rehype Plugins

- [`rehype-pre-language`](https://www.npmjs.com/package/rehype-pre-language)
  – Rehype plugin to add language information as a property to `pre` element
- [`rehype-highlight-code-lines`](https://www.npmjs.com/package/rehype-highlight-code-lines)
  – Rehype plugin to add line numbers to code blocks and allow highlighting of desired code lines
- [`rehype-code-meta`](https://www.npmjs.com/package/rehype-code-meta)
  – Rehype plugin to copy `code.data.meta` to `code.properties.metastring`
- [`rehype-image-toolkit`](https://www.npmjs.com/package/rehype-image-toolkit)
  – Rehype plugin to enhance Markdown image syntax `![]()` and Markdown/MDX media elements (`<img>`, `<audio>`, `<video>`) by auto-linking bracketed or parenthesized image URLs, wrapping them in `<figure>` with optional captions, unwrapping images/videos/audio from paragraph, parsing directives in title for styling and adding attributes, and dynamically converting images into `<video>` or `<audio>` elements based on file extension.

### My Recma Plugins

- [`recma-mdx-escape-missing-components`](https://www.npmjs.com/package/recma-mdx-escape-missing-components)
  – Recma plugin to set the default value `() => null` for the Components in MDX in case of missing or not provided so as not to throw an error
- [`recma-mdx-change-props`](https://www.npmjs.com/package/recma-mdx-change-props)
  – Recma plugin to change the `props` parameter into the `_props` in the `function _createMdxContent(props) {/* */}` in the compiled source in order to be able to use `{props.foo}` like expressions. It is useful for the `next-mdx-remote` or `next-mdx-remote-client` users in `nextjs` applications.
- [`recma-mdx-change-imports`](https://www.npmjs.com/package/recma-mdx-change-imports)
  – Recma plugin to convert import declarations for assets and media with relative links into variable declarations with string URLs, enabling direct asset URL resolution in compiled MDX.
- [`recma-mdx-import-media`](https://www.npmjs.com/package/recma-mdx-import-media)
  – Recma plugin to turn media relative paths into import declarations for both markdown and html syntax in MDX.
- [`recma-mdx-import-react`](https://www.npmjs.com/package/recma-mdx-import-react)
  – Recma plugin to ensure getting `React` instance from the arguments and to make the runtime props `{React, jsx, jsxs, jsxDev, Fragment}` is available in the dynamically imported components in the compiled source of MDX.
- [`recma-mdx-html-override`](https://www.npmjs.com/package/recma-mdx-html-override)
  – Recma plugin to allow selected raw HTML elements to be overridden via MDX components.
- [`recma-mdx-interpolate`](https://www.npmjs.com/package/recma-mdx-interpolate)
  – Recma plugin to enable interpolation of identifiers wrapped in curly braces within the `alt`, `src`, `href`, and `title` attributes of markdown link and image syntax in MDX.

### My Unist/Mdast/Hast Utils and Unified Plugins

I also build low-level utilities and plugins for the Unified ecosystem that can be used across Remark, Rehype, Recma, and other unist-based abstract syntax trees (ASTs).

- [`unist-util-find-between`](https://www.npmjs.com/package/unist-util-find-between)
  – Unist utility to find the nodes between two nodes.
- [`unified-log-tree`](https://www.npmjs.com/package/unified-log-tree)
  – Unified plugin to log abstract syntax trees (ASTs) for debugging without mutating.
- [`mdast-util-compose`](https://www.npmjs.com/package/mdast-util-compose)
  – Mdast utility to compose multiple independent trees into a single mutable tree without mutating the original trees.
- [`hast-util-compose`](https://www.npmjs.com/package/hast-util-compose)
  – Hast utility to compose multiple independent trees into a single mutable tree without mutating the original trees.
- [`unified-ast-transform`](https://www.npmjs.com/package/unified-ast-transform)
  – Utility to transform syntax trees with Unified-compatible transformers, without a processor.

## License

[MIT License](./LICENSE) © ipikuka

<!-- Definitions -->

[npm]: https://docs.npmjs.com/cli/install
[esm]: https://gist.github.com/sindresorhus/a39789f98801d908bbc7ff3ecc99d99c
[esmsh]: https://esm.sh
[unist]: https://github.com/syntax-tree/unist
[node]: https://github.com/syntax-tree/unist#node
[api-transform]: #transform
[api-transformSync]: #transformsync
[unified]: https://github.com/unifiedjs/unified
[trough]: https://github.com/wooorm/trough
[vfile]: https://github.com/vfile/vfile
[transformer]: https://github.com/unifiedjs/unified#transformer
[mdast]: https://github.com/syntax-tree/mdast
[hast]: https://github.com/syntax-tree/hast

[badge-npm-version]: https://img.shields.io/npm/v/unified-ast-transform
[badge-npm-download]:https://img.shields.io/npm/dt/unified-ast-transform
[url-npm-package]: https://www.npmjs.com/package/unified-ast-transform
[url-github-package]: https://github.com/ipikuka/unified-ast-transform

[badge-license]: https://img.shields.io/github/license/ipikuka/unified-ast-transform
[url-license]: https://github.com/ipikuka/unified-ast-transform/blob/main/LICENSE

[badge-publish-to-npm]: https://github.com/ipikuka/unified-ast-transform/actions/workflows/publish.yml/badge.svg
[url-publish-github-actions]: https://github.com/ipikuka/unified-ast-transform/actions/workflows/publish.yml

[badge-typescript]: https://img.shields.io/npm/types/unified-ast-transform
[url-typescript]: https://www.typescriptlang.org/

[badge-codecov]: https://codecov.io/gh/ipikuka/unified-ast-transform/graph/badge.svg
[url-codecov]: https://codecov.io/gh/ipikuka/unified-ast-transform

[badge-type-coverage]: https://img.shields.io/badge/dynamic/json.svg?label=type-coverage&prefix=%E2%89%A5&suffix=%&query=$.typeCoverage.atLeast&uri=https%3A%2F%2Fraw.githubusercontent.com%2Fipikuka%2Funified-ast-transform%2Fmain%2Fpackage.json
