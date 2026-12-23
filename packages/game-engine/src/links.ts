import type { Dependency, RepositoryPath } from '@structyra/core';

/** For each file, the files at the other end and one reference as evidence. */
export type Links = ReadonlyMap<RepositoryPath, ReadonlyMap<RepositoryPath, Dependency>>;

export interface Graph {
  readonly uses: Links;
  readonly usedBy: Links;
}

/** Without `includesGuesses`, only references with exactly one target count. */
export function createGraph(dependencies: readonly Dependency[], includesGuesses: boolean): Graph {
  const uses = new Map<RepositoryPath, Map<RepositoryPath, Dependency>>();
  const usedBy = new Map<RepositoryPath, Map<RepositoryPath, Dependency>>();
  const add = (
    links: Map<RepositoryPath, Map<RepositoryPath, Dependency>>,
    from: RepositoryPath,
    to: RepositoryPath,
    evidence: Dependency,
  ): void => {
    const known = links.get(from) ?? new Map<RepositoryPath, Dependency>();
    links.set(from, known);
    if (evidence.status === 'verified' ? known.get(to)?.status !== 'verified' : !known.has(to)) {
      known.set(to, evidence);
    }
  };
  for (const dependency of dependencies) {
    if (dependency.targets.length > 1 && !includesGuesses) continue;
    for (const target of dependency.targets) {
      if (target === dependency.from) continue;
      add(uses, dependency.from, target, dependency);
      add(usedBy, target, dependency.from, dependency);
    }
  }
  return { uses, usedBy };
}

export interface Arrival {
  readonly evidence: Dependency;
  readonly distance: number;
}

/**
 * Every file reached from the start, nearest first, with how it was reached. Stops as soon as more
 * than `limit` files are found.
 */
export function reach(
  links: Links,
  start: RepositoryPath,
  limit = Infinity,
): Map<RepositoryPath, Arrival> {
  const arrivals = new Map<RepositoryPath, Arrival>();
  const queue = [start];
  for (const previous of queue) {
    const distance = (arrivals.get(previous)?.distance ?? 0) + 1;
    for (const [path, evidence] of links.get(previous) ?? []) {
      if (path === start || arrivals.has(path)) continue;
      arrivals.set(path, { evidence, distance });
      if (arrivals.size > limit) return arrivals;
      queue.push(path);
    }
  }
  return arrivals;
}
