import type { Dependency, FileAnalysis } from '@structyra/core';
import type { City, Street } from './city.js';

/** One car stands for up to this many dependencies. */
export const DEPENDENCIES_PER_CAR = 5;
export const MAX_CARS = 6;
/** One person stands for up to this many functions and classes. */
export const SYMBOLS_PER_PERSON = 10;
export const MAX_PEOPLE = 6;

/** What moves on the street around one block. */
export interface Traffic {
  readonly street: Street;
  /** Dependencies between the files of the block and files outside it. */
  readonly crossings: number;
  /** Symbols declared in the files directly in the directory, counted on their innermost street. */
  readonly symbols: number;
  readonly cars: number;
  readonly people: number;
}

const directoryOf = (path: string): string => path.slice(0, Math.max(path.lastIndexOf('/'), 0));

/** The directory and all above it, except the root. */
function ancestors(directory: string): string[] {
  const names = directory === '' ? [] : directory.split('/');
  return names.map((_, index) => names.slice(0, index + 1).join('/'));
}

/** Only dependencies with exactly one known target count, because the others would be guesses. */
export function createTraffic(
  city: City,
  files: readonly FileAnalysis[],
  dependencies: readonly Dependency[],
): Traffic[] {
  const crossings = { directory: new Map<string, number>(), files: new Map<string, number>() };
  const symbols = new Map<string, number>();
  const add = (counts: Map<string, number>, key: string, amount = 1): void => {
    counts.set(key, (counts.get(key) ?? 0) + amount);
  };
  for (const { path, syntax } of files) {
    add(symbols, directoryOf(path), syntax?.symbols.length ?? 0);
  }
  for (const { from, targets } of dependencies) {
    const [target] = targets;
    if (target === undefined || targets.length > 1) continue;
    const start = directoryOf(from);
    const end = directoryOf(target);
    if (start === end) continue;
    add(crossings.files, start);
    add(crossings.files, end);
    const around = [new Set(ancestors(start)), new Set(ancestors(end))] as const;
    for (const path of around[0].symmetricDifference(around[1])) add(crossings.directory, path);
  }
  const hasOwnStreet = new Set(
    city.streets.filter(({ surrounds }) => surrounds === 'files').map(({ path }) => path),
  );
  return city.streets.map((street) => {
    const crossing = crossings[street.surrounds].get(street.path) ?? 0;
    const isInnermost = street.surrounds === 'files' || !hasOwnStreet.has(street.path);
    const declared = isInnermost ? (symbols.get(street.path) ?? 0) : 0;
    return {
      street,
      crossings: crossing,
      symbols: declared,
      cars: Math.min(Math.ceil(crossing / DEPENDENCIES_PER_CAR), MAX_CARS),
      people: Math.min(Math.ceil(declared / SYMBOLS_PER_PERSON), MAX_PEOPLE),
    };
  });
}
