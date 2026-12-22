import type { Node } from 'web-tree-sitter';
import { createParser, type ModuleParser, type ReferenceReader } from './parser.js';

const QUERY = `
(comment) @comment
(module . (comment)* . (expression_statement . (string) @comment .))
(class_definition body: (block . (comment)* . (expression_statement . (string) @comment .)))
(function_definition body: (block . (comment)* . (expression_statement . (string) @comment .)))

(import_statement name: (dotted_name) @import)
(import_statement name: (aliased_import name: (dotted_name) @import))
(import_from_statement) @from
(future_import_statement) @future
(call
  function: [(identifier) (attribute)] @call
  arguments: (argument_list . (_) @argument)
  (#match? @call "^(__import__|import_module|importlib[.]import_module)$"))

(class_definition name: (_) @name) @class
(function_definition name: (_) @name) @function

[(if_statement) (elif_clause) (for_statement) (while_statement) (except_clause)
 (conditional_expression) (boolean_operator) (for_in_clause) (if_clause)] @decision
((case_clause) @decision (#not-match? @decision "^case +_ *:"))
`;

/** Imports under `if TYPE_CHECKING:` never run. */
function isTypeOnly(statement: Node): boolean {
  let child = statement;
  for (let node = statement.parent; node !== null; node = node.parent) {
    const condition = node.type === 'if_statement' ? node.childForFieldName('condition') : null;
    if (
      condition !== null &&
      /^(?:\w+\.)?TYPE_CHECKING$/.test(condition.text) &&
      node.childForFieldName('consequence')?.id === child.id
    ) {
      return true;
    }
    child = node;
  }
  return false;
}

const withoutSpaces = (node: Node | null): string => node?.text.replace(/[\s\\]+/g, '') ?? '';

const readReference: ReferenceReader = (captures) => {
  const [first, argument] = captures;
  if (first === undefined) return undefined;
  const { node } = first;
  const line = node.startPosition.row + 1;

  switch (first.name) {
    case 'call': {
      const literal = /^(['"])([\w.]+)\1$/.exec(argument?.node.text ?? '')?.[2];
      // A leading dot is relative to another argument, which may be computed.
      return literal === undefined || literal.startsWith('.')
        ? undefined
        : { specifier: literal, kind: 'dynamic-import', typeOnly: false, line };
    }
    case 'future':
      return { specifier: '__future__', kind: 'import', typeOnly: false, line };
    case 'from': {
      const names = node
        .childrenForFieldName('name')
        .map((name) => withoutSpaces(name.childForFieldName('name') ?? name));
      return {
        specifier: withoutSpaces(node.childForFieldName('module_name')),
        names,
        kind: 'import',
        typeOnly: isTypeOnly(node),
        line,
      };
    }
    default:
      return { specifier: withoutSpaces(node), kind: 'import', typeOnly: isTypeOnly(node), line };
  }
};

export async function createPythonParsers(): Promise<ReadonlyMap<string, ModuleParser>> {
  const parser = await createParser(
    'tree-sitter-python/tree-sitter-python.wasm',
    QUERY,
    readReference,
  );
  return new Map(['py', 'pyi'].map((extension) => [extension, parser]));
}
