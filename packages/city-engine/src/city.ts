import type { RepositoryPath } from '@structyra/core';

/** Raise this whenever the same snapshot would produce a different city. */
export const LAYOUT_VERSION = '4';

/** Axis-aligned ground area. `x` and `z` are its centre. */
export interface Rect {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
}

/** Files up to this many lines of code are houses. */
export const HOUSE_MAX_LINES = 60;
/** Files up to this many lines of code are blocks. Longer ones are towers. */
export const BLOCK_MAX_LINES = 400;

/** Shape of a building, decided only by the lines of code. */
export type BuildingKind = 'house' | 'block' | 'tower';

export interface Building {
  readonly path: RepositoryPath;
  readonly kind: BuildingKind;
  readonly x: number;
  readonly z: number;
  /** Height of the ground it stands on. */
  readonly elevation: number;
  /** Side of the square base. Grows with the number of symbols. */
  readonly size: number;
  /** Grows with the square root of the lines of code. */
  readonly height: number;
}

/** A file that is not code. */
export interface Tree {
  readonly path: RepositoryPath;
  readonly x: number;
  readonly z: number;
  readonly elevation: number;
  /** Side of its square plot. */
  readonly size: number;
  readonly height: number;
}

/** The road around one block. Roads of neighbouring blocks meet in the middle. */
export interface Street {
  /** The directory that the block belongs to or is. Empty for the repository root. */
  readonly path: string;
  /** A whole directory, or only the files that sit directly in it. */
  readonly surrounds: 'directory' | 'files';
  /** What the road goes around: a subdirectory, or the files directly in a directory. */
  readonly block: Rect;
  /** From one block to the next. Wider near the repository root. */
  readonly width: number;
  readonly elevation: number;
}

/** A directory: a raised plate with its own files and the plates of its subdirectories. */
export interface District {
  /** Empty for the repository root. */
  readonly path: string;
  readonly level: number;
  readonly elevation: number;
  readonly plate: Rect;
  /** Code files in this directory and all directories below it. */
  readonly fileCount: number;
}

export interface City {
  readonly layoutVersion: string;
  readonly buildings: readonly Building[];
  readonly trees: readonly Tree[];
  readonly streets: readonly Street[];
  /** Parents come before their children. */
  readonly districts: readonly District[];
  readonly width: number;
  readonly depth: number;
}
