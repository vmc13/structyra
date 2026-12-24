/** The part of `node:module` that the analyzer uses, for the browser. */
import javascript from 'tree-sitter-javascript/tree-sitter-javascript.wasm?url';
import python from 'tree-sitter-python/tree-sitter-python.wasm?url';
import tsx from 'tree-sitter-typescript/tree-sitter-tsx.wasm?url';
import typescript from 'tree-sitter-typescript/tree-sitter-typescript.wasm?url';

const GRAMMARS: Readonly<Record<string, string>> = {
  'tree-sitter-javascript/tree-sitter-javascript.wasm': javascript,
  'tree-sitter-python/tree-sitter-python.wasm': python,
  'tree-sitter-typescript/tree-sitter-tsx.wasm': tsx,
  'tree-sitter-typescript/tree-sitter-typescript.wasm': typescript,
};

/** The names known to the Node.js that built the site. */
declare const NODE_BUILTINS: readonly string[];
const builtins = new Set(NODE_BUILTINS);

export const isBuiltin = (name: string): boolean =>
  builtins.has(name) || (name.startsWith('node:') && builtins.has(name.slice(5)));

export const createRequire = () => ({
  resolve: (name: string): string => {
    const address = GRAMMARS[name];
    if (address === undefined) throw new Error(`Missing grammar ${name}`);
    return new URL(address, location.href).href;
  },
});
