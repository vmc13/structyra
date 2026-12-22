import { createRequire } from 'node:module';
import type { CodeSymbol, DependencyKind } from '@structyra/core';
import { Language, Parser, Query, type Node, type QueryCapture } from 'web-tree-sitter';
import { countCodeLines } from './code-lines.js';

export interface ModuleReference {
  readonly specifier: string;
  /** Names taken from the module, when each of them may be a module itself. */
  readonly names?: readonly string[];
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

/** Reads one reference, or returns `undefined` when its target is computed at runtime. */
export type ReferenceReader = (captures: readonly QueryCapture[]) => ModuleReference | undefined;

const require = createRequire(import.meta.url);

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

/** A function written directly in a Python class body is a method. */
function isInClassBody(definition: Node): boolean {
  for (let node = definition.parent; node !== null; node = node.parent) {
    if (node.type === 'class_definition') return true;
    if (node.type === 'function_definition') return false;
  }
  return false;
}

function interpret(
  source: string,
  root: Node,
  query: Query,
  readReference: ReferenceReader,
): ParsedModule {
  const definitions: OpenSymbol[] = [];
  const decisions: Node[] = [];
  const comments: Node[] = [];
  const references: ModuleReference[] = [];
  let computedImports = 0;

  for (const { captures } of query.matches(root)) {
    const [first] = captures;
    if (first === undefined) continue;
    const { name: capture, node } = first;
    switch (capture) {
      case 'comment':
        comments.push(node);
        break;
      case 'decision':
        decisions.push(node);
        break;
      case 'class':
      case 'function':
      case 'method': {
        const name = captures.find((other) => other.name === 'name')?.node.text ?? '';
        const kind = capture === 'function' && isInClassBody(node) ? 'method' : capture;
        definitions.push({ node, name, kind, decisions: 0 });
        break;
      }
      default: {
        const reference = readReference(captures);
        if (reference === undefined) computedImports += 1;
        else references.push(reference);
      }
    }
  }

  const inSourceOrder = (a: Node, b: Node): number =>
    a.startIndex - b.startIndex || b.endIndex - a.endIndex;
  definitions.sort((a, b) => inSourceOrder(a.node, b.node));
  decisions.sort(inSourceOrder);
  comments.sort(inSourceOrder);
  references.sort((a, b) => a.line - b.line);

  return {
    codeLines: countCodeLines(source, comments),
    ...collectSymbols(definitions, decisions),
    hasErrors: root.hasError,
    references,
    computedImports,
  };
}

/** Loads a grammar shipped in an npm package. */
export async function createParser(
  wasm: string,
  querySource: string,
  readReference: ReferenceReader,
): Promise<ModuleParser> {
  await Parser.init();
  const language = await Language.load(require.resolve(wasm));
  const parser = new Parser();
  parser.setLanguage(language);
  const query = new Query(language, querySource);
  return (source) => {
    const tree = parser.parse(source);
    if (tree === null) throw new Error('The parser returned no tree');
    try {
      return interpret(source, tree.rootNode, query, readReference);
    } finally {
      tree.delete();
    }
  };
}
