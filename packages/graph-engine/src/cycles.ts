import { compareCodeUnits, type Dependency, type RepositoryPath } from '@structyra/core';

export interface DependencyCycles {
  /**
   * Groups of files where every file reaches all the others, largest first. A group may hold several
   * overlapping cycles.
   */
  readonly groups: readonly (readonly RepositoryPath[])[];
  groupOf(path: RepositoryPath): readonly RepositoryPath[] | undefined;
  /** The references of one shortest cycle that starts and ends at the file, in order. */
  shortestThrough(path: RepositoryPath): readonly Dependency[];
}

type Links = ReadonlyMap<RepositoryPath, ReadonlyMap<RepositoryPath, Dependency>>;

/** One reference per pair of files, preferring a verified one as evidence. */
function linkFiles(dependencies: readonly Dependency[]): Links {
  const links = new Map<RepositoryPath, Map<RepositoryPath, Dependency>>();
  for (const dependency of dependencies) {
    const { from, targets, typeOnly, status } = dependency;
    const [target] = targets;
    // Type imports disappear when the code runs, and an ambiguous target would only be a guess.
    if (typeOnly || target === undefined || targets.length > 1 || target === from) continue;
    const known = links.get(from) ?? new Map<RepositoryPath, Dependency>();
    links.set(from, known);
    if (!known.has(target) || (status === 'verified' && known.get(target)?.status !== 'verified')) {
      known.set(target, dependency);
    }
  }
  return links;
}

/** Tarjan's strongly connected components, without recursion so that long chains are safe. */
function findGroups(links: Links): RepositoryPath[][] {
  const order = new Map<RepositoryPath, number>();
  const lowest = new Map<RepositoryPath, number>();
  const open: RepositoryPath[] = [];
  const isOpen = new Set<RepositoryPath>();
  const groups: RepositoryPath[][] = [];

  const enter = (path: RepositoryPath) => {
    lowest.set(path, order.size);
    order.set(path, order.size);
    open.push(path);
    isOpen.add(path);
    return { path, targets: (links.get(path) ?? new Map<RepositoryPath, Dependency>()).keys() };
  };
  const lower = (path: RepositoryPath, value = Infinity): void => {
    lowest.set(path, Math.min(lowest.get(path) ?? Infinity, value));
  };

  for (const root of links.keys()) {
    if (order.has(root)) continue;
    const visiting = [enter(root)];
    for (let current = visiting.at(-1); current !== undefined; current = visiting.at(-1)) {
      const { path, targets } = current;
      const next = targets.next();
      if (next.done !== true) {
        if (!order.has(next.value)) visiting.push(enter(next.value));
        else if (isOpen.has(next.value)) lower(path, order.get(next.value));
        continue;
      }
      visiting.pop();
      const parent = visiting.at(-1);
      if (parent !== undefined) lower(parent.path, lowest.get(path));
      if (lowest.get(path) === order.get(path)) {
        const group = open.splice(open.lastIndexOf(path));
        for (const member of group) isOpen.delete(member);
        if (group.length > 1) groups.push(group.sort(compareCodeUnits));
      }
    }
  }
  return groups.sort((a, b) => b.length - a.length || compareCodeUnits(a[0] ?? '', b[0] ?? ''));
}

export function createDependencyCycles(dependencies: readonly Dependency[]): DependencyCycles {
  const links = linkFiles(dependencies);
  const groups = findGroups(links);
  const groupByPath = new Map(groups.flatMap((group) => group.map((path) => [path, group])));

  function shortestThrough(path: RepositoryPath): readonly Dependency[] {
    if (!groupByPath.has(path)) return [];
    // Breadth first, remembering the reference that first led to each file.
    const arrivedBy = new Map<RepositoryPath, Dependency>();
    const queue = [path];
    for (const current of queue) {
      for (const [target, dependency] of links.get(current) ?? []) {
        if (arrivedBy.has(target)) continue;
        arrivedBy.set(target, dependency);
        if (target !== path) {
          queue.push(target);
          continue;
        }
        const cycle = [dependency];
        for (let step = dependency; step.from !== path;) {
          const previous = arrivedBy.get(step.from);
          if (previous === undefined) break;
          cycle.unshift(previous);
          step = previous;
        }
        return cycle;
      }
    }
    return [];
  }

  return { groups, groupOf: (path) => groupByPath.get(path), shortestThrough };
}
