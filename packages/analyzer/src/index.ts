import {
  compareCodeUnits,
  type Analysis,
  type Dependency,
  type FileAnalysis,
  type RepositoryPath,
} from '@structyra/core';
import { countCodeLines } from './code-lines.js';
import { extensionOf, languageOf } from './languages.js';
import { createPythonParsers } from './parse-python.js';
import { createTypeScriptParsers } from './parse-typescript.js';
import type { ModuleReference } from './parser.js';
import { createPythonResolver } from './resolve-python.js';
import { createModuleResolver } from './resolve-typescript.js';
import { ANALYZER_VERSION } from './version.js';

export { ANALYZER_VERSION };

const RESOLUTION_CONFIG = /(?:^|\/)(?:package\.json|[^/]*[jt]sconfig[^/]*\.json)$/;

/** Whether a file appears as code. */
export const isCode = (path: RepositoryPath): boolean => languageOf(path) !== undefined;

/** Whether the content of this file influences the analysis. */
export const needsContent = (path: RepositoryPath): boolean =>
  isCode(path) || RESOLUTION_CONFIG.test(path);

export interface RepositoryAnalyzer {
  /** Pass `undefined` for a file that was too large to read. */
  add(path: RepositoryPath, bytes: Uint8Array | undefined): void;
  finish(): Analysis;
}

/**
 * Analyses the files of one commit. `paths` lists every file in it, including those never added.
 * Nothing is executed and nothing is read from disk.
 */
export async function createRepositoryAnalyzer(
  paths: readonly RepositoryPath[],
): Promise<RepositoryAnalyzer> {
  const parsers = new Map([...(await createTypeScriptParsers()), ...(await createPythonParsers())]);
  const decoder = new TextDecoder();
  const configurationFiles = new Map<RepositoryPath, string>();
  const files: FileAnalysis[] = [];
  const references: (ModuleReference & { from: RepositoryPath })[] = [];
  let computedImports = 0;
  let oversizedFiles = 0;

  return {
    add(path, bytes) {
      const language = languageOf(path);
      if (bytes === undefined) {
        if (language !== undefined) oversizedFiles += 1;
        return;
      }
      const source = decoder.decode(bytes);
      if (RESOLUTION_CONFIG.test(path)) configurationFiles.set(path, source);
      if (language === undefined) return;

      const parse = parsers.get(extensionOf(path));
      if (parse === undefined) {
        files.push({ path, language, codeLines: countCodeLines(source) });
        return;
      }
      const { codeLines, complexity, symbols, hasErrors, ...module } = parse(source);
      files.push({ path, language, codeLines, syntax: { complexity, symbols, hasErrors } });
      computedImports += module.computedImports;
      for (const reference of module.references) references.push({ from: path, ...reference });
    },

    finish() {
      const resolve = createModuleResolver(paths, configurationFiles);
      const resolvePython = createPythonResolver(paths);
      files.sort((a, b) => compareCodeUnits(a.path, b.path));
      const dependencies = references
        .flatMap(({ names, ...reference }): Dependency[] => {
          const { from, specifier } = reference;
          return languageOf(from) === 'Python'
            ? resolvePython(from, specifier, names).map((found) => ({ ...reference, ...found }))
            : [{ ...reference, ...resolve(from, specifier) }];
        })
        .sort((a, b) => compareCodeUnits(a.from, b.from) || a.line - b.line);
      return {
        analyzerVersion: ANALYZER_VERSION,
        files,
        otherFiles: paths.filter((path) => languageOf(path) === undefined).sort(compareCodeUnits),
        dependencies,
        coverage: {
          unparsedFiles: files.filter(({ syntax }) => syntax === undefined).length,
          oversizedFiles,
          computedImports,
        },
      };
    },
  };
}
