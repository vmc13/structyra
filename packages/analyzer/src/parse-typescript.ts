import type { DependencyKind } from '@structyra/core';
import type { Node } from 'web-tree-sitter';
import { createParser, type ModuleParser, type ReferenceReader } from './parser.js';

const COMMON_QUERY = `
(comment) @comment
(import_statement source: (string) @import)
(export_statement source: (string) @re-export)
(call_expression function: (import) arguments: (arguments . (_) @dynamic-import))
(call_expression
  function: (identifier) @_require
  arguments: (arguments . (_) @require)
  (#eq? @_require "require"))

(class_declaration name: (_) @name) @class
(variable_declarator name: (identifier) @name value: (class)) @class
(function_declaration name: (_) @name) @function
(generator_function_declaration name: (_) @name) @function
(variable_declarator name: (identifier) @name
  value: [(arrow_function) (function_expression) (generator_function)]) @function
(method_definition name: (_) @name) @method

[(if_statement) (for_statement) (for_in_statement) (while_statement) (do_statement)
 (switch_case) (catch_clause) (ternary_expression)] @decision
(binary_expression operator: ["&&" "||" "??"]) @decision
`;

const JAVASCRIPT_QUERY = `${COMMON_QUERY}
(field_definition property: (_) @name value: [(arrow_function) (function_expression)]) @method
`;

const TYPESCRIPT_QUERY = `${COMMON_QUERY}
(public_field_definition name: (_) @name value: [(arrow_function) (function_expression)]) @method
(abstract_class_declaration name: (_) @name) @class
(import_require_clause source: (string) @require)
`;

/** Returns the literal text of a plain string, or `undefined` when it is computed or escaped. */
function literalValue(node: Node): string | undefined {
  const isPlainTemplate =
    node.type === 'template_string' && !node.text.includes('${') && !node.text.includes('\\');
  const isPlainString = node.type === 'string' && !node.text.includes('\\');
  return isPlainTemplate || isPlainString ? node.text.slice(1, -1) : undefined;
}

function isTypeOnly(reference: Node): boolean {
  const statement = reference.parent;
  return statement !== null && /^(?:import|export)\s+type\s+(?!from\b|,)/.test(statement.text);
}

const readReference: ReferenceReader = (captures) => {
  // `require` is matched by name first, so the module is always the last capture.
  const capture = captures.at(-1);
  const specifier = capture && literalValue(capture.node);
  if (specifier === undefined) return undefined;
  const kind = capture?.name as DependencyKind;
  const line = (capture?.node.startPosition.row ?? 0) + 1;
  const typeOnly =
    (kind === 'import' || kind === 're-export') &&
    capture !== undefined &&
    isTypeOnly(capture.node);
  return { specifier, kind, typeOnly, line };
};

/** Returns a parser for each supported extension. */
export async function createTypeScriptParsers(): Promise<ReadonlyMap<string, ModuleParser>> {
  const [typescript, tsx, javascript] = await Promise.all([
    createParser(
      'tree-sitter-typescript/tree-sitter-typescript.wasm',
      TYPESCRIPT_QUERY,
      readReference,
    ),
    createParser('tree-sitter-typescript/tree-sitter-tsx.wasm', TYPESCRIPT_QUERY, readReference),
    createParser(
      'tree-sitter-javascript/tree-sitter-javascript.wasm',
      JAVASCRIPT_QUERY,
      readReference,
    ),
  ]);
  return new Map([
    ...['ts', 'mts', 'cts'].map((ext) => [ext, typescript] as const),
    ['tsx', tsx] as const,
    ...['js', 'jsx', 'mjs', 'cjs'].map((ext) => [ext, javascript] as const),
  ]);
}
