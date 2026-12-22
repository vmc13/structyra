import type { Dependency, RepositoryPath } from '@structyra/core';

export { createDependencyCycles, type DependencyCycles } from './cycles.js';

export interface DependencyIndex {
  /** Every reference written in the file, including external and unresolved ones. */
  outgoing(path: RepositoryPath): readonly Dependency[];
  /** Every reference that may lead to the file. */
  incoming(path: RepositoryPath): readonly Dependency[];
  /** Number of distinct repository files this file uses. */
  fanOut(path: RepositoryPath): number;
  /** Number of distinct repository files that use this file. */
  fanIn(path: RepositoryPath): number;
}

/** Ambiguous references count towards every candidate. References from a file to itself do not. */
export function createDependencyIndex(dependencies: readonly Dependency[]): DependencyIndex {
  const outgoing = Map.groupBy(dependencies, ({ from }) => from);
  const incoming = new Map<RepositoryPath, Dependency[]>();
  for (const dependency of dependencies) {
    for (const target of new Set(dependency.targets)) {
      if (target === dependency.from) continue;
      const known = incoming.get(target);
      if (known === undefined) incoming.set(target, [dependency]);
      else known.push(dependency);
    }
  }
  return {
    outgoing: (path) => outgoing.get(path) ?? [],
    incoming: (path) => incoming.get(path) ?? [],
    fanOut: (path) =>
      new Set(outgoing.get(path)?.flatMap(({ targets }) => targets)).difference(new Set([path]))
        .size,
    fanIn: (path) => new Set(incoming.get(path)?.map(({ from }) => from)).size,
  };
}
