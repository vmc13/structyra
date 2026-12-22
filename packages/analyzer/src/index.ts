import {
  compareCodeUnits,
  type Analysis,
  type Dependency,
  type FileAnalysis,
  type RepositoryPath,
} from '@structyra/core';
import { countCodeLines } from './code-lines.js';
import { extensionOf, languageOf } from './languages.js';
import { createTypeScriptParsers, type ModuleReference } from './parse-typescript.js';
import { createModuleResolver } from './resolve-typescript.js';

/** Raise this whenever the same source would produce a different analysis. */
export const ANALYZER_VERSION = '2';

const RESOLUTION_CONFIG = /(?:^|\/)(?:package\.json|[^/]*[jt]sconfig[^/]*\.json)$/;

export interface RepositoryAnalyzer {
  /** Whether the content of this file influences the analysis. */
  needsContent(path: RepositoryPath): boolean;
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
  const parsers = await createTypeScriptParsers();
  const decoder = new TextDecoder();
  const configurationFiles = new Map<RepositoryPath, string>();
  const files: FileAnalysis[] = [];
  const references: (ModuleReference & { from: RepositoryPath })[] = [];
  let computedImports = 0;
  let oversizedFiles = 0;

  return {
    needsContent: (path) => languageOf(path) !== undefined || RESOLUTION_CONFIG.test(path),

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
      files.sort((a, b) => compareCodeUnits(a.path, b.path));
      const dependencies = references
        .map((reference): Dependency => ({
          ...reference,
          ...resolve(reference.from, reference.specifier),
        }))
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
