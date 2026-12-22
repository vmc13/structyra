import type { RepositoryPath } from './repository-path.js';

export type DependencyStatus = 'verified' | 'inferred' | 'ambiguous' | 'unresolved' | 'external';

export type DependencyKind = 'import' | 're-export' | 'dynamic-import' | 'require';

/** One reference from a file to a module, exactly as the static analysis understood it. */
export interface Dependency {
  readonly from: RepositoryPath;
  /**
   * As written in the source. For `from a import b` in Python it is `a`, or `a.b` when `b` is a
   * module of its own.
   */
  readonly specifier: string;
  readonly status: DependencyStatus;
  /** One path when verified or inferred, several when ambiguous, none otherwise. */
  readonly targets: readonly RepositoryPath[];
  readonly kind: DependencyKind;
  readonly typeOnly: boolean;
  readonly line: number;
  /** Name of the resolution rule that produced this result. */
  readonly rule: string;
}

export interface CodeSymbol {
  /** Qualified with its class, for example `Parser.parse`. */
  readonly name: string;
  readonly kind: 'class' | 'function' | 'method';
  readonly line: number;
  readonly endLine: number;
  /** Cyclomatic complexity. Classes have none of their own. */
  readonly complexity?: number;
}

export interface FileAnalysis {
  readonly path: RepositoryPath;
  readonly language: string;
  /** Lines holding more than whitespace and, when parsed, more than comments. */
  readonly codeLines: number;
  /** Present only for files whose language Structyra parses. */
  readonly syntax?: {
    /** Named functions plus every decision point in the file. */
    readonly complexity: number;
    readonly symbols: readonly CodeSymbol[];
    /** The parser recovered from errors, so symbols and dependencies may be incomplete. */
    readonly hasErrors: boolean;
  };
}

export interface AnalysisCoverage {
  /** Programming language files Structyra recognises but does not parse yet. */
  readonly unparsedFiles: number;
  /** Code files left out because they are too large to read. */
  readonly oversizedFiles: number;
  /** Imports whose target is computed at runtime and cannot be known statically. */
  readonly computedImports: number;
}

export interface Analysis {
  readonly analyzerVersion: string;
  /** Sorted by path. */
  readonly files: readonly FileAnalysis[];
  /** Documentation, data, configuration, media and other files that are not code. Sorted. */
  readonly otherFiles: readonly RepositoryPath[];
  /** Sorted by origin, then by line. */
  readonly dependencies: readonly Dependency[];
  readonly coverage: AnalysisCoverage;
}

export interface Snapshot extends Analysis {
  readonly schemaVersion: 2;
  readonly repository: { readonly owner: string; readonly name: string };
  readonly commitSha: string;
}
