import { createRequire } from 'node:module';
import type { CodeSymbol, DependencyKind } from '@structyra/core';
import { Language, Parser, Query, type Node, type QueryCapture } from 'web-tree-sitter';
import { countCodeLines } from './code-lines.js';

export interface ModuleReference {
  readonly specifier: string;
  readonly kind: DependencyKind;
  readonly typeOnly: boolean;
  readonly line: number;
}

export interface ParsedModule {
  readonly codeLines: number;
  readonly complexity: number;
  readonly symbols: readonly CodeSymbol[];
  readonly hasErrors: boolean;
  readonly references: readonly ModuleReference[];
  readonly computedImports: number;
}

export type ModuleParser = (source: string) => ParsedModule;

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

const require = createRequire(import.meta.url);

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

interface OpenSymbol {
  readonly node: Node;
  readonly name: string;
  readonly kind: CodeSymbol['kind'];
  decisions: number;
}

function collectSymbols(
  definitions: readonly OpenSymbol[],
  decisions: readonly Node[],
): { symbols: CodeSymbol[]; complexity: number } {
  // Both lists are in source order, so one stack finds the innermost named scope of each item.
  const stack: OpenSymbol[] = [];
  const closeBefore = (index: number): void => {
    while (stack.length > 0 && (stack.at(-1)?.node.endIndex ?? 0) <= index) stack.pop();
  };

  const qualifiedNames = new Map<OpenSymbol, string>();
  let next = 0;
  const openUntil = (index: number): void => {
    for (
      let definition = definitions[next];
      definition !== undefined && definition.node.startIndex <= index;
      definition = definitions[next]
    ) {
      closeBefore(definition.node.startIndex);
      const owner = stack.findLast(({ kind }) => kind === 'class');
      const isMember = definition.kind === 'method' && owner !== undefined;
      qualifiedNames.set(
        definition,
        isMember
          ? `${qualifiedNames.get(owner) ?? owner.name}.${definition.name}`
          : definition.name,
      );
      stack.push(definition);
      next += 1;
    }
  };

  for (const decision of decisions) {
    openUntil(decision.startIndex);
    closeBefore(decision.startIndex);
    const scope = stack.findLast(({ kind }) => kind !== 'class');
    if (scope !== undefined) scope.decisions += 1;
  }
  openUntil(Number.POSITIVE_INFINITY);

  const symbols = definitions.map((definition): CodeSymbol => ({
    name: qualifiedNames.get(definition) ?? definition.name,
    kind: definition.kind,
    line: definition.node.startPosition.row + 1,
    endLine: definition.node.endPosition.row + 1,
    ...(definition.kind === 'class' ? {} : { complexity: 1 + definition.decisions }),
  }));
  const functions = definitions.filter(({ kind }) => kind !== 'class').length;
  return { symbols, complexity: functions + decisions.length };
}

function interpret(source: string, root: Node, query: Query): ParsedModule {
  const definitions: OpenSymbol[] = [];
  const decisions: Node[] = [];
  const comments: Node[] = [];
  const references: ModuleReference[] = [];
  let computedImports = 0;

  const addReference = ({ name, node }: QueryCapture): void => {
    const specifier = literalValue(node);
    if (specifier === undefined) computedImports += 1;
    else {
      const kind = name as DependencyKind;
      const typeOnly = (kind === 'import' || kind === 're-export') && isTypeOnly(node);
      references.push({ specifier, kind, typeOnly, line: node.startPosition.row + 1 });
    }
  };

  for (const { captures } of query.matches(root)) {
    const [first] = captures;
    if (first === undefined) continue;
    const name = captures.find((capture) => capture.name === 'name')?.node.text;
    switch (first.name) {
      case 'comment':
        comments.push(first.node);
        break;
      case 'decision':
        decisions.push(first.node);
        break;
      case 'class':
      case 'function':
      case 'method':
        definitions.push({ node: first.node, name: name ?? '', kind: first.name, decisions: 0 });
        break;
      case '_require': {
        const argument = captures[1];
        if (argument !== undefined) addReference(argument);
        break;
      }
      default:
        addReference(first);
    }
  }

  const inSourceOrder = (a: Node, b: Node): number =>
    a.startIndex - b.startIndex || b.endIndex - a.endIndex;
  definitions.sort((a, b) => inSourceOrder(a.node, b.node));
  decisions.sort(inSourceOrder);
  references.sort((a, b) => a.line - b.line);

  return {
    codeLines: countCodeLines(source, comments),
    ...collectSymbols(definitions, decisions),
    hasErrors: root.hasError,
    references,
    computedImports,
  };
}

async function createParser(wasm: string, querySource: string): Promise<ModuleParser> {
  const language = await Language.load(require.resolve(wasm));
  const parser = new Parser();
  parser.setLanguage(language);
  const query = new Query(language, querySource);
  return (source) => {
    const tree = parser.parse(source);
    if (tree === null) throw new Error('The parser returned no tree');
    try {
      return interpret(source, tree.rootNode, query);
    } finally {
      tree.delete();
    }
  };
}

/** Loads the grammars once and returns a parser for each supported extension. */
export async function createTypeScriptParsers(): Promise<ReadonlyMap<string, ModuleParser>> {
  await Parser.init();
  const [typescript, tsx, javascript] = await Promise.all([
    createParser('tree-sitter-typescript/tree-sitter-typescript.wasm', TYPESCRIPT_QUERY),
    createParser('tree-sitter-typescript/tree-sitter-tsx.wasm', TYPESCRIPT_QUERY),
    createParser('tree-sitter-javascript/tree-sitter-javascript.wasm', JAVASCRIPT_QUERY),
  ]);
  return new Map([
    ...['ts', 'mts', 'cts'].map((ext) => [ext, typescript] as const),
    ['tsx', tsx] as const,
    ...['js', 'jsx', 'mjs', 'cjs'].map((ext) => [ext, javascript] as const),
  ]);
}
