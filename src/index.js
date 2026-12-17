/**
 * @import {Node} from 'unist'
 * @import {VFile} from 'vfile'
 * @import {
 *   Pluggable as UnifiedPluggable,
 *   PluggableList as UnifiedPluggableList,
 *   Plugin as UnifiedPlugin,
 *   Transformer as UnifiedTransformer,
 *   TransformCallback
 * } from 'unified'
 */

/**
 * @typedef {UnifiedPluggable} Pluggable
 */

/**
 * @typedef {UnifiedPluggableList} PluggableList
 */

/**
 * @template {unknown[]} [PluginParameters=[]]
 * @template {string | Node | undefined} [Input=Node]
 * @template [Output=Input]
 * @typedef {UnifiedPlugin<PluginParameters, Input, Output>} Plugin
 */

/**
 * @template {Node} [Input=Node]
 * @template {Node} [Output=Input]
 * @typedef {UnifiedTransformer<Input, Output>} Transformer
 */

/**
 * @template {Node} T
 * @typedef {object} TransformResult
 * @property {T} tree
 *   Transformed tree.
 * @property {VFile} file
 *   Resulting file.
 */

import { trough } from "trough";

/**
 * Execute initialized transformers sequentially on a tree and file.
 *
 * @template {Node} T
 * @param {T} tree
 *   Original tree.
 * @param {VFile} file
 *   Original file.
 * @param {readonly Transformer<NoInfer<T>, NoInfer<T>>[]} transformers
 *   Initialized transformers, in execution order.
 * @returns {Promise<TransformResult<T>>}
 *   Transformed tree and resulting file.
 */
export function transform(tree, file, transformers) {
  return new Promise((resolve, reject) => {
    const pipeline = trough();
    for (const transformer of transformers) pipeline.use(transformer);

    /** @type {TransformCallback<T>} */
    const done = (error, outputTree, outputFile) => {
      if (error) reject(error);
      // On success, trough preserves the input arguments for omitted outputs.
      else
        resolve({
          tree: /** @type {T} */ (outputTree),
          file: /** @type {VFile} */ (outputFile),
        });
    };

    pipeline.run(tree, file, done);
  });
}

/**
 * Execute initialized transformers synchronously on a tree and file.
 * Throws if the pipeline cannot complete synchronously.
 *
 * @template {Node} T
 * @param {T} tree
 *   Original tree.
 * @param {VFile} file
 *   Original file.
 * @param {readonly Transformer<NoInfer<T>, NoInfer<T>>[]} transformers
 *   Initialized transformers, in execution order.
 * @returns {TransformResult<T>}
 *   Transformed tree and resulting file.
 */
export function transformSync(tree, file, transformers) {
  let active = true;
  /** @type {Error | undefined} */
  let failure;
  /** @type {TransformResult<T> | undefined} */
  let result;

  const pipeline = trough();

  // Leave transformer arity and completion handling to trough. A late success
  // must not reach another transformer once the synchronous call has ended.
  /** @type {Transformer<T>} */
  const guard = (_tree, _file, next) => {
    if (active) next();
  };

  for (const transformer of transformers) pipeline.use(transformer).use(guard);

  /** @type {TransformCallback<T>} */
  const done = (error, outputTree, outputFile) => {
    if (!active) return;
    if (error) failure = error;
    else
      result = { tree: /** @type {T} */ (outputTree), file: /** @type {VFile} */ (outputFile) };
  };

  try {
    pipeline.run(tree, file, done);
  } finally {
    active = false;
  }

  if (failure) throw failure;
  if (!result) {
    throw new Error(
      "[unified-ast-transform] transformSync could not complete synchronously. Use transform instead.",
    );
  }
  return result;
}
