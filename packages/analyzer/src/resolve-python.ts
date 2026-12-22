import type { RepositoryPath } from '@structyra/core';
import { PYTHON_STANDARD_LIBRARY } from './python-standard-library.js';
import type { Resolution } from './resolve-typescript.js';

export interface PythonResolution extends Resolution {
  readonly specifier: string;
}

export type PythonResolver = (
  from: RepositoryPath,
  specifier: string,
  names?: readonly string[],
) => readonly PythonResolution[];

const PROJECT_FILE = /(?:^|\/)(?:pyproject\.toml|setup\.py|setup\.cfg)$/;
/** Folders that commonly hold the packages of a project, relative to the project. */
const SOURCE_FOLDERS = ['', 'src', 'lib', 'python'];

const parentOf = (path: string): string => path.slice(0, Math.max(path.lastIndexOf('/'), 0));
const join = (...parts: readonly string[]): string => parts.filter(Boolean).join('/');

/**
 * Resolves Python imports from file names alone. Relative imports follow the rules of the language,
 * so they are verified. Absolute ones depend on `sys.path`, which only exists when the program runs,
 * so the best they can be is inferred.
 */
export function createPythonResolver(paths: readonly RepositoryPath[]): PythonResolver {
  const files = new Map<string, RepositoryPath>(paths.map((path) => [path, path]));
  const projects = new Set(paths.filter((path) => PROJECT_FILE.test(path)).map(parentOf));
  const projectRoots = [...projects].flatMap((path) =>
    SOURCE_FOLDERS.map((dir) => join(path, dir)),
  );

  /** The file Python would load. A package wins over a module with the same name. */
  const findModule = (path: string): RepositoryPath | undefined =>
    [`${path}/__init__.py`, `${path}.py`, `${path}/__init__.pyi`, `${path}.pyi`]
      .map((name) => files.get(name.replace(/^\//, '')))
      .find(Boolean);
  const isPackage = (directory: string): boolean =>
    findModule(directory)?.includes('/__init__.') ?? false;

  /** Folder that must be on `sys.path` for the package holding this file to be importable. */
  const importRoots = new Map<string, string>();
  function importRootOf(directory: string): string {
    const known = importRoots.get(directory);
    if (known !== undefined) return known;
    const isInside = directory !== '' && isPackage(directory);
    const root = isInside ? importRootOf(parentOf(directory)) : directory;
    importRoots.set(directory, root);
    return root;
  }

  /** Splits `from module import names` into the modules it really loads. */
  function loadedModules(
    base: string,
    specifier: string,
    names: readonly string[],
  ): { specifier: string; target: RepositoryPath | undefined }[] {
    const module = findModule(base);
    // ponytail: a name that is both a submodule and a value set in `__init__.py` counts as the
    // submodule. Reading what `__init__.py` defines would tell them apart.
    const submodules = names.flatMap((name) => {
      const target = findModule(join(base, name));
      const separator = specifier.endsWith('.') ? '' : '.';
      return target === undefined ? [] : [{ specifier: specifier + separator + name, target }];
    });
    const usesModule = names.length === 0 || submodules.length < names.length;
    return usesModule ? [{ specifier, target: module }, ...submodules] : submodules;
  }

  function resolveRelative(
    from: RepositoryPath,
    specifier: string,
    names: readonly string[],
  ): PythonResolution[] {
    const level = /^\.+/.exec(specifier)?.[0].length ?? 0;
    const rule = 'python-relative';
    const folders = parentOf(from).split('/').filter(Boolean);
    if (level - 1 > folders.length) {
      return [{ specifier, status: 'unresolved', targets: [], rule }];
    }
    const base = folders.slice(0, folders.length - level + 1);
    const path = join(...base, ...specifier.slice(level).split('.'));
    return loadedModules(path, specifier, names).map((loaded) =>
      loaded.target === undefined
        ? { specifier: loaded.specifier, status: 'unresolved', targets: [], rule }
        : { specifier: loaded.specifier, status: 'verified', targets: [loaded.target], rule },
    );
  }

  function resolveAbsolute(
    from: RepositoryPath,
    specifier: string,
    names: readonly string[],
  ): PythonResolution[] {
    const segments = specifier.split('.');
    const [topLevel = ''] = segments;
    const loadFrom = (root: string): ReturnType<typeof loadedModules> | undefined => {
      const loaded = loadedModules(join(root, ...segments), specifier, names);
      return loaded.some(({ target }) => target !== undefined) ? loaded : undefined;
    };
    const infer = (loaded: ReturnType<typeof loadedModules>, rule: string): PythonResolution[] =>
      loaded.map(({ specifier: name, target }) => ({
        specifier: name,
        status: target === undefined ? 'unresolved' : 'inferred',
        targets: target === undefined ? [] : [target],
        rule,
      }));

    const ownRoot = importRootOf(parentOf(from));
    const own = loadFrom(ownRoot);
    if (own !== undefined) return infer(own, 'python-own-root');
    if (PYTHON_STANDARD_LIBRARY.has(topLevel)) {
      return [{ specifier, status: 'external', targets: [], rule: 'python-standard-library' }];
    }

    const ancestors: string[] = [];
    for (let directory = parentOf(from); ; directory = parentOf(directory)) {
      ancestors.push(...SOURCE_FOLDERS.map((folder) => join(directory, folder)));
      if (directory === '') break;
    }
    // Other projects can be installed next to this one, but their loose scripts, such as `build.py`,
    // would only match by accident.
    const installed = projectRoots.filter((root) => isPackage(join(root, topLevel)));
    // A folder inside a package is not on `sys.path`.
    const roots = [...new Set([...ancestors, ...installed])].filter(
      (root) => root === '' || !isPackage(root),
    );
    const candidates = roots.map(loadFrom).filter((loaded) => loaded !== undefined);
    const [first] = candidates;
    if (first !== undefined) {
      const targets = [
        ...new Set(candidates.flatMap((loaded) => loaded.flatMap(({ target }) => target ?? []))),
      ];
      return candidates.length === 1
        ? infer(first, 'python-project-root')
        : [{ specifier, status: 'ambiguous', targets, rule: 'python-project-root' }];
    }
    const isLocal = [ownRoot, ...roots].some((root) => isPackage(join(root, topLevel)));
    return [
      isLocal
        ? { specifier, status: 'unresolved', targets: [], rule: 'python-project-root' }
        : { specifier, status: 'external', targets: [], rule: 'package' },
    ];
  }

  return (from, specifier, names = []) =>
    specifier.startsWith('.')
      ? resolveRelative(from, specifier, names)
      : resolveAbsolute(from, specifier, names);
}
