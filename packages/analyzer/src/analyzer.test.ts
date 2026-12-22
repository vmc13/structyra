import { parseRepositoryPath, type Analysis, type RepositoryPath } from '@structyra/core';
import { describe, expect, it } from 'vitest';
import { createRepositoryAnalyzer, needsContent } from './index.js';

function toPath(raw: string): RepositoryPath {
  const path = parseRepositoryPath(raw);
  if (path === undefined) throw new Error(`Bad fixture path: ${raw}`);
  return path;
}

async function analyze(files: Record<string, string>): Promise<Analysis> {
  const analyzer = await createRepositoryAnalyzer(Object.keys(files).map(toPath));
  for (const [path, source] of Object.entries(files)) {
    if (needsContent(toPath(path))) analyzer.add(toPath(path), Buffer.from(source));
  }
  return analyzer.finish();
}

/** Resolves one specifier written in `src/main.ts`. */
async function resolve(specifier: string, others: Record<string, string>, from = 'src/main.ts') {
  const { dependencies } = await analyze({ ...others, [from]: `import '${specifier}';` });
  const found = dependencies.find((dependency) => dependency.from === from);
  return [found?.status, ...(found?.targets ?? [])];
}

describe('symbols and metrics', () => {
  it('names functions, methods and classes and scores each one', async () => {
    const { files } = await analyze({
      'a.ts': `// comment only
import x from 'x'; /* trailing */

export abstract class Shape {
  handler = () => (this.a ? 1 : 2);
  area(n: number) {
    if (n > 0 && n < 5) return [1].map((v) => v || 0);
    return n ?? 1;
  }
}
/* block
   comment */
function* walk() { for (const a of b) { try { a(); } catch { } } }
const pick = (k: string) => { switch (k) { case 'a': return 1; default: return 2; } };
if (x) walk();
`,
    });
    const [file] = files;
    expect(file?.codeLines).toBe(11);
    expect(file?.syntax?.symbols).toEqual([
      { name: 'Shape', kind: 'class', line: 4, endLine: 10 },
      { name: 'Shape.handler', kind: 'method', line: 5, endLine: 5, complexity: 2 },
      { name: 'Shape.area', kind: 'method', line: 6, endLine: 9, complexity: 5 },
      { name: 'walk', kind: 'function', line: 13, endLine: 13, complexity: 3 },
      { name: 'pick', kind: 'function', line: 14, endLine: 14, complexity: 2 },
    ]);
    // Four functions and nine decisions, one of them outside any function.
    expect(file?.syntax?.complexity).toBe(13);
  });

  it('parses JSX, JavaScript and code with syntax errors', async () => {
    const { files, otherFiles } = await analyze({
      'a.tsx': 'export const View = () => <div>{ok && <b />}</div>;',
      'b.js': 'class A { run = () => {}; }\nconst B = class { go() {} };',
      'c.ts': 'function broken( {',
      'd.go': 'package main\n',
      'README.md': '# hi',
    });
    expect(files.map(({ path }) => path)).toEqual(['a.tsx', 'b.js', 'c.ts', 'd.go']);
    expect(otherFiles).toEqual(['README.md']);
    expect(files[0]?.syntax?.symbols).toMatchObject([{ name: 'View', complexity: 2 }]);
    expect(files[1]?.syntax?.symbols.map(({ name }) => name)).toEqual(['A', 'A.run', 'B', 'B.go']);
    expect(files[2]?.syntax?.hasErrors).toBe(true);
    expect(files[3]?.syntax).toBeUndefined();
  });
});

describe('module references', () => {
  it('extracts every static form and counts computed ones', async () => {
    const { dependencies, coverage } = await analyze({
      'b.ts': '',
      'a.ts': `import './b';
import type { T } from './b';
import type from './b';
export * from './b';
export type { U } from './b';
const c = await import('./b');
const d = require('./b');
import e = require('./b');
const f = import(\`./\${name}\`);
// import './comment';
const text = "import './string'";
`,
    });
    expect(dependencies.map(({ line, kind, typeOnly }) => [line, kind, typeOnly])).toEqual([
      [1, 'import', false],
      [2, 'import', true],
      [3, 'import', false],
      [4, 're-export', false],
      [5, 're-export', true],
      [6, 'dynamic-import', false],
      [7, 'require', false],
      [8, 'require', false],
    ]);
    expect(dependencies.every(({ targets }) => targets[0] === 'b.ts')).toBe(true);
    expect(coverage.computedImports).toBe(1);
  });
});

describe('module resolution', () => {
  const app = {
    'tsconfig.json': '{ "extends": "./base.tsconfig.json", /* ok */ "include": ["src"], }',
    'base.tsconfig.json': '{ "compilerOptions": { "paths": { "@/*": ["./src/*"] } } }',
    'src/util.ts': '',
    'src/lib/index.ts': '',
    'src/theme.css': '',
    'src/logo.png': '',
  };

  it.each([
    ['./util', 'verified', 'src/util.ts'],
    ['./util.js', 'verified', 'src/util.ts'],
    ['./lib', 'verified', 'src/lib/index.ts'],
    ['@/util', 'verified', 'src/util.ts'],
    ['./theme.css', 'verified', 'src/theme.css'],
    ['./theme.css?inline', 'verified', 'src/theme.css'],
    ['./util?worker', 'verified', 'src/util.ts'],
    ['@/logo.png', 'verified', 'src/logo.png'],
  ])('resolves %s', async (specifier, status, target) => {
    expect(await resolve(specifier, app)).toEqual([status, target]);
  });

  it.each([
    ['./missing', 'unresolved'],
    ['../../../etc/passwd', 'unresolved'],
    ['@/missing', 'unresolved'],
    ['~/unknown', 'unresolved'],
    ['node:fs', 'external'],
    ['fs/promises', 'external'],
    ['react', 'external'],
    ['@scope/pkg/deep', 'external'],
    ['https://esm.sh/x', 'external'],
  ])('reports %s as %s', async (specifier, status) => {
    expect(await resolve(specifier, app)).toEqual([status]);
  });

  it.each(['.', './', '..', '../'])('resolves the folder import %s', async (specifier) => {
    const files = { 'src/index.ts': '', 'src/a/index.ts': '' };
    const expected = specifier.startsWith('..') ? 'src/index.ts' : 'src/a/index.ts';
    expect(await resolve(specifier, files, 'src/a/b.ts')).toEqual(['verified', expected]);
  });

  it('uses the nearest configuration', async () => {
    const files = {
      'tsconfig.json': '{ "compilerOptions": { "paths": { "#x": ["./root.ts"] } } }',
      'root.ts': '',
      'pkg/tsconfig.json': '{ "compilerOptions": { "paths": { "#x": ["./near.ts"] } } }',
      'pkg/near.ts': '',
    };
    expect(await resolve('#x', files, 'pkg/deep/a.ts')).toEqual(['verified', 'pkg/near.ts']);
    expect(await resolve('#x', files, 'other/a.ts')).toEqual(['verified', 'root.ts']);
  });

  it('prefers the implementation next to a declaration file', async () => {
    expect(await resolve('./x', { 'src/x.d.ts': '', 'src/x.js': '' })).toEqual([
      'verified',
      'src/x.js',
    ]);
  });

  it('infers workspace packages and maps build output to source', async () => {
    const manifest = JSON.stringify({
      name: '@acme/ui',
      exports: { '.': { types: './dist/index.d.ts' }, './button': './dist/button.js' },
    });
    const files = {
      'packages/ui/package.json': manifest,
      'packages/ui/src/index.ts': '',
      'packages/ui/src/button.tsx': '',
    };
    expect(await resolve('@acme/ui', files)).toEqual(['inferred', 'packages/ui/src/index.ts']);
    expect(await resolve('@acme/ui/button', files)).toEqual([
      'inferred',
      'packages/ui/src/button.tsx',
    ]);
    expect(await resolve('@acme/ui/nope', files)).toEqual(['unresolved']);
  });

  it('reports every candidate when two packages share a name', async () => {
    const files = {
      'a/package.json': '{ "name": "dup" }',
      'a/index.js': '',
      'b/package.json': '{ "name": "dup" }',
      'b/index.js': '',
    };
    expect(await resolve('dup', files)).toEqual(['ambiguous', 'a/index.js', 'b/index.js']);
  });

  it('survives hostile and malformed configuration', async () => {
    const files = {
      'tsconfig.json': '{ "extends": ["/etc/passwd", "../../outside.json", "./tsconfig.json"] }',
      'package.json': '[not json',
      'x/package.json': '{ "name": "constructor", "exports": { "__proto__": null } }',
      'src/util.ts': '',
    };
    expect(await resolve('./util', files)).toEqual(['verified', 'src/util.ts']);
    expect(await resolve('constructor', files)).toEqual(['unresolved']);
  });
});

it('gives the same result whatever the order of the files', async () => {
  const files = { 'b.ts': "import './a';", 'a.ts': "import './b'; import './b';", 'Z.ts': '' };
  const reversed = Object.fromEntries(Object.entries(files).reverse());
  expect(JSON.stringify(await analyze(files))).toBe(JSON.stringify(await analyze(reversed)));
});

describe('Python', () => {
  it('names functions, methods and classes and scores each one', async () => {
    const { files } = await analyze({
      'a.py': `"""Module
docstring"""
# comment
class Shape:
    '''One line.'''

    @property
    def area(self):
        if self.a and self.b:
            return [x for x in self.c if x]
        elif self.d:
            return 1

    async def load(self):
        def inner():
            return 1 if self.a else 2
        return inner

def pick(k):
    match k:
        case 1:
            return 1
        case _:
            return 2
`,
    });
    const [file] = files;
    expect(file?.codeLines).toBe(17);
    expect(file?.syntax?.hasErrors).toBe(false);
    expect(file?.syntax?.symbols).toEqual([
      { name: 'Shape', kind: 'class', line: 4, endLine: 17 },
      { name: 'Shape.area', kind: 'method', line: 8, endLine: 12, complexity: 6 },
      { name: 'Shape.load', kind: 'method', line: 14, endLine: 17, complexity: 1 },
      { name: 'inner', kind: 'function', line: 15, endLine: 16, complexity: 2 },
      { name: 'pick', kind: 'function', line: 19, endLine: 24, complexity: 2 },
    ]);
  });

  const project = {
    'pyproject.toml': '',
    'src/app/__init__.py': '',
    'src/app/util.py': '',
    'src/app/sub/__init__.py': '',
    'src/app/sub/deep.py': '',
    'src/app/types.py': '',
    'tests/helpers.py': '',
  };
  const imports = async (source: string, from = 'src/app/main.py', files = project) => {
    const { dependencies, coverage } = await analyze({ ...files, [from]: source });
    return {
      found: dependencies.map(({ specifier, status, targets }) => [specifier, status, ...targets]),
      typeOnly: dependencies.map((dependency) => dependency.typeOnly),
      computed: coverage.computedImports,
    };
  };

  it.each([
    ['from . import util', '.util', 'verified', 'src/app/util.py'],
    ['from .util import x as y', '.util', 'verified', 'src/app/util.py'],
    ['from .sub import thing', '.sub', 'verified', 'src/app/sub/__init__.py'],
    ['from .sub import (\n  deep,\n)', '.sub.deep', 'verified', 'src/app/sub/deep.py'],
    ['import app.sub.deep as d', 'app.sub.deep', 'inferred', 'src/app/sub/deep.py'],
    ['from app.util import *', 'app.util', 'inferred', 'src/app/util.py'],
    ['import_module("app.util")', 'app.util', 'inferred', 'src/app/util.py'],
  ])('resolves %s', async (source, ...expected) => {
    expect((await imports(source)).found).toEqual([expected]);
  });

  it.each([
    ['from .missing import x', '.missing', 'unresolved'],
    ['from ..... import x', '.....', 'unresolved'],
    ['import app.missing', 'app.missing', 'unresolved'],
    ['import types', 'types', 'external'],
    ['import os.path', 'os.path', 'external'],
    ['from __future__ import annotations', '__future__', 'external'],
    ['import requests', 'requests', 'external'],
  ])('does not locate %s', async (source, ...expected) => {
    expect((await imports(source)).found).toEqual([expected]);
  });

  it('splits an import that takes both a module and a value', async () => {
    expect((await imports('from .sub import deep, value')).found).toEqual([
      ['.sub', 'verified', 'src/app/sub/__init__.py'],
      ['.sub.deep', 'verified', 'src/app/sub/deep.py'],
    ]);
  });

  it('finds packages under src and modules next to a script', async () => {
    const { found } = await imports('import app\nimport helpers', 'tests/test_app.py');
    expect(found).toEqual([
      ['app', 'inferred', 'src/app/__init__.py'],
      ['helpers', 'inferred', 'tests/helpers.py'],
    ]);
  });

  it('reports every candidate when two projects hold the same package', async () => {
    const files = { ...project, 'other/setup.py': '', 'other/app/__init__.py': '' };
    expect((await imports('import app', 'tests/test_app.py', files)).found).toEqual([
      ['app', 'ambiguous', 'src/app/__init__.py', 'other/app/__init__.py'],
    ]);
  });

  it('does not mistake unrelated scripts for a package', async () => {
    const files = { ...project, 'examples/one/setup.py': '', 'examples/one/build.py': '' };
    const { found } = await imports('import build\nimport main.core', 'src/app/main.py', files);
    expect(found).toEqual([
      ['build', 'external'],
      ['main.core', 'external'],
    ]);
  });

  it('marks imports for type checking and counts computed ones', async () => {
    const source = `if TYPE_CHECKING:
    from .util import A
else:
    from .util import B
import_module(name)
import_module('.util', package)
`;
    expect(await imports(source)).toMatchObject({ typeOnly: [true, false], computed: 2 });
  });
});
