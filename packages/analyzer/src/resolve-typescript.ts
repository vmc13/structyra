/* eslint-disable @typescript-eslint/no-deprecated -- analysed projects still use `baseUrl` */
import { isBuiltin } from 'node:module';
import { posix } from 'node:path';
import type { DependencyStatus, RepositoryPath } from '@structyra/core';
import ts from 'typescript';

export interface Resolution {
  readonly status: DependencyStatus;
  readonly targets: readonly RepositoryPath[];
  readonly rule: string;
}

export type ModuleResolver = (from: RepositoryPath, specifier: string) => Resolution;

/** Virtual mount point. Nothing here ever touches the real filesystem. */
const ROOT = '/repository';
const PACKAGE_NAME = /^(?:@[a-z\d][\w.-]*\/)?[a-z\d][\w.-]*(?=\/|$)/i;
const URL_LIKE = /^[a-z][a-z\d+.-]*:/i;
const BUILD_DIRECTORY = /^(?:dist|lib|build|out|esm|cjs)\//;
const SCRIPT_EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];

const external = (rule: string): Resolution => ({ status: 'external', targets: [], rule });
const unresolved = (rule: string): Resolution => ({ status: 'unresolved', targets: [], rule });

/** Collects string targets from a package.json `exports` or `main` value, in declared order. */
function exportTargets(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(exportTargets);
  return typeof value === 'object' && value !== null
    ? Object.values(value).flatMap(exportTargets)
    : [];
}

/** Returns the text matched by `*` in a tsconfig path pattern, or `undefined` without a match. */
function matchAlias(pattern: string, specifier: string): string | undefined {
  const [prefix = '', suffix] = pattern.split('*');
  if (suffix === undefined) return specifier === pattern ? '' : undefined;
  const matches =
    specifier.length >= prefix.length + suffix.length &&
    specifier.startsWith(prefix) &&
    specifier.endsWith(suffix);
  return matches ? specifier.slice(prefix.length, specifier.length - suffix.length) : undefined;
}

function parseManifest(text: string | undefined): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(text ?? '');
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Resolves JavaScript and TypeScript specifiers with the TypeScript compiler's own rules, over an
 * in-memory view of the repository. Dependencies are never installed.
 */
export function createModuleResolver(
  paths: readonly RepositoryPath[],
  configurationFiles: ReadonlyMap<RepositoryPath, string>,
): ModuleResolver {
  const files = new Map(paths.map((path) => [`${ROOT}/${path}`, path]));
  const directories = new Set<string>();
  for (const file of files.keys()) {
    for (let dir = posix.dirname(file); !directories.has(dir); dir = posix.dirname(dir)) {
      directories.add(dir);
    }
  }
  const readFile = (file: string): string | undefined => {
    const path = files.get(file);
    return path === undefined ? undefined : configurationFiles.get(path);
  };
  const host = {
    fileExists: (file: string) => files.has(file),
    readFile,
    directoryExists: (directory: string) => directories.has(directory.replace(/(?<=.)\/$/, '')),
    getCurrentDirectory: () => ROOT,
    getDirectories: () => [],
    readDirectory: () => [],
    useCaseSensitiveFileNames: true,
  };

  const optionsByDirectory = new Map<string, ts.CompilerOptions>();
  function optionsFor(directory: string): ts.CompilerOptions {
    const known = optionsByDirectory.get(directory);
    if (known !== undefined) return known;

    const config = ['tsconfig.json', 'jsconfig.json']
      .map((name) => posix.join(directory, name))
      .find((file) => files.has(file));
    let options: ts.CompilerOptions = {};
    if (config !== undefined) {
      const { config: json } = ts.readConfigFile(config, readFile) as { config?: unknown };
      const parsed = ts.parseJsonConfigFileContent(json ?? {}, host, directory, {}, config);
      options = parsed.options;
    } else if (directory !== ROOT && directory !== '/') {
      options = optionsFor(posix.dirname(directory));
    }

    const { baseUrl, paths: aliases, pathsBasePath, rootDirs } = options;
    const relevant: ts.CompilerOptions = {
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      allowJs: true,
      resolveJsonModule: true,
      ...(baseUrl === undefined ? {} : { baseUrl }),
      ...(aliases === undefined ? {} : { paths: aliases }),
      ...(pathsBasePath === undefined ? {} : { pathsBasePath }),
      ...(rootDirs === undefined ? {} : { rootDirs }),
    };
    optionsByDirectory.set(directory, relevant);
    return relevant;
  }

  const packages = new Map<string, { directory: string; manifest: Record<string, unknown> }[]>();
  for (const [path, text] of configurationFiles) {
    if (posix.basename(path) !== 'package.json') continue;
    const manifest = parseManifest(text);
    const name = manifest?.['name'];
    if (manifest === undefined || typeof name !== 'string') continue;
    const directory = posix.dirname(`${ROOT}/${path}`);
    packages.set(name, [...(packages.get(name) ?? []), { directory, manifest }]);
  }

  /** Finds a source file for a path that may name compiled output or omit its extension. */
  function findSource(directory: string, target: string): RepositoryPath | undefined {
    const relative = posix.normalize(target).replace(/^\.?\//, '');
    const inSource = relative.replace(BUILD_DIRECTORY, 'src/');
    for (const candidate of new Set([relative, inSource, relative.replace(BUILD_DIRECTORY, '')])) {
      const stem = candidate.replace(/(?:\.d)?\.[cm]?[jt]sx?$/, '');
      const variants = [
        ...SCRIPT_EXTENSIONS.map((extension) => stem + extension),
        ...SCRIPT_EXTENSIONS.map((extension) => posix.join(stem, `index${extension}`)),
        candidate,
      ];
      const found = variants.map((name) => files.get(posix.join(directory, name))).find(Boolean);
      if (found !== undefined) return found;
    }
    return undefined;
  }

  function resolveWorkspacePackage(specifier: string, name: string): Resolution {
    const matches = packages.get(name);
    if (matches === undefined) return external('package');
    const subpath = specifier.slice(name.length + 1);

    const targets = matches.flatMap(({ directory, manifest }) => {
      const entryPoints = manifest['exports'];
      const isMap = typeof entryPoints === 'object' && entryPoints !== null;
      const declared = isMap
        ? (entryPoints as Record<string, unknown>)[subpath === '' ? '.' : `./${subpath}`]
        : undefined;
      const candidates =
        subpath === ''
          ? [
              ...exportTargets(manifest['source']),
              ...exportTargets(declared ?? (isMap && '.' in entryPoints ? [] : entryPoints)),
              ...exportTargets([manifest['types'], manifest['module'], manifest['main']]),
              'src/index',
              'index',
            ]
          : [...exportTargets(declared), subpath, `src/${subpath}`];
      const found = candidates.map((target) => findSource(directory, target)).find(Boolean);
      return found === undefined ? [] : [found];
    });

    const [first] = targets;
    if (first === undefined) return unresolved('workspace-package');
    // The link between a package name and its folder is made by the package manager, not by the code.
    return {
      status: targets.length === 1 ? 'inferred' : 'ambiguous',
      targets,
      rule: 'workspace-package',
    };
  }

  /** Assets that bundlers accept but TypeScript does not resolve, such as stylesheets and images. */
  function findAsset(
    importer: string,
    specifier: string,
    options: ts.CompilerOptions,
  ): RepositoryPath | undefined {
    if (specifier.startsWith('.')) {
      return files.get(posix.join(posix.dirname(importer), specifier));
    }
    const base = options.baseUrl ?? (options['pathsBasePath'] as string | undefined) ?? ROOT;
    for (const [pattern, targets] of Object.entries(options.paths ?? {})) {
      const matched = matchAlias(pattern, specifier);
      if (matched === undefined) continue;
      for (const target of targets) {
        const found = files.get(
          posix.resolve(
            base,
            target.replace('*', () => matched),
          ),
        );
        if (found !== undefined) return found;
      }
    }
    return undefined;
  }

  function preferImplementation(path: RepositoryPath): RepositoryPath {
    const stem = /^(.*)\.d\.([cm]?)ts$/.exec(path);
    if (stem === null) return path;
    const [, base = '', variant = ''] = stem;
    return files.get(`${ROOT}/${base}.${variant}js`) ?? path;
  }

  return (from, specifier) => {
    if (isBuiltin(specifier)) return external('node-builtin');
    if (URL_LIKE.test(specifier)) return external('url');

    const importer = `${ROOT}/${from}`;
    const options = optionsFor(posix.dirname(importer));
    const isRelative = /^\.{1,2}(?:\/|$)/.test(specifier);
    // Bundlers use a query to choose how a file is loaded. It does not change which file it is.
    const name = specifier.replace(/\?.*$/, '');

    const resolved = ts.resolveModuleName(name, importer, options, host).resolvedModule;
    const target = resolved && files.get(resolved.resolvedFileName);
    if (target !== undefined) {
      return {
        status: 'verified',
        targets: [preferImplementation(target)],
        rule: isRelative ? 'relative-path' : 'tsconfig-or-package-map',
      };
    }
    const asset = findAsset(importer, name, options);
    if (asset !== undefined) return { status: 'verified', targets: [asset], rule: 'exact-file' };
    if (isRelative) return unresolved('relative-path');

    const packageName = PACKAGE_NAME.exec(name)?.[0];
    const isAlias = Object.keys(options.paths ?? {}).some(
      // A bare `*` matches everything, so it says nothing about the author's intent.
      (pattern) => pattern !== '*' && matchAlias(pattern, name) !== undefined,
    );
    if (packageName === undefined || (isAlias && !packages.has(packageName))) {
      return unresolved('path-alias');
    }
    return resolveWorkspacePackage(name, packageName);
  };
}
