import type { RepositoryPath } from '@structyra/core';

/** Raise this whenever the same snapshot would produce a different city. */
export const LAYOUT_VERSION = '2';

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

/** A directory: a raised plate. The gaps between the plates on it are its streets. */
export interface District {
  /** Empty for the repository root. */
  readonly path: string;
  readonly level: number;
  readonly elevation: number;
  readonly plate: Rect;
  /** Files in this directory and all directories below it. */
  readonly fileCount: number;
}

export interface City {
  readonly layoutVersion: string;
  readonly buildings: readonly Building[];
  /** Parents come before their children. */
  readonly districts: readonly District[];
  readonly width: number;
  readonly depth: number;
}
