import { createCity, type City } from '@structyra/city-engine';
import type { FileAnalysis, RepositoryPath, Snapshot } from '@structyra/core';
import {
  createDependencyCycles,
  createDependencyIndex,
  type DependencyCycles,
  type DependencyIndex,
} from '@structyra/graph-engine';

/** Where a file stands: a building, or a tree when it is not code. */
export interface Place {
  readonly path: RepositoryPath;
  readonly x: number;
  readonly z: number;
  readonly elevation: number;
  readonly height: number;
  /** Side of its square plot. */
  readonly size: number;
}

/** Everything the interface needs to show one snapshot. */
export interface World {
  readonly snapshot: Snapshot;
  readonly city: City;
  readonly dependencies: DependencyIndex;
  readonly cycles: DependencyCycles;
  readonly files: ReadonlyMap<RepositoryPath, FileAnalysis>;
  readonly places: ReadonlyMap<RepositoryPath, Place>;
}

export function createWorld(snapshot: Snapshot): World {
  const city = createCity(snapshot.files, snapshot.otherFiles);
  return {
    snapshot,
    city,
    dependencies: createDependencyIndex(snapshot.dependencies),
    cycles: createDependencyCycles(snapshot.dependencies),
    files: new Map(snapshot.files.map((file) => [file.path, file])),
    places: new Map([...city.buildings, ...city.trees].map((place) => [place.path, place])),
  };
}

/**
 * The selected file and every file it uses or is used by. When looking at cycles, the files of its
 * group instead.
 */
export function relatedFiles(
  { dependencies, cycles }: World,
  selected: RepositoryPath | undefined,
  showsCycles: boolean,
): ReadonlySet<RepositoryPath> | undefined {
  if (selected === undefined) return undefined;
  const group = showsCycles ? cycles.groupOf(selected) : undefined;
  if (group !== undefined) return new Set(group);
  return new Set([
    selected,
    ...dependencies.outgoing(selected).flatMap(({ targets }) => targets),
    ...dependencies.incoming(selected).map(({ from }) => from),
  ]);
}

const encodePath = (path: string): string => path.split('/').map(encodeURIComponent).join('/');

/** Where the browser reads the exact text that was analysed. Structyra keeps no source code. */
export function rawUrl({ snapshot }: World, path: RepositoryPath): string {
  const { owner, name } = snapshot.repository;
  return `https://raw.githubusercontent.com/${owner}/${name}/${snapshot.commitSha}/${encodePath(path)}`;
}

export function sourceUrl({ snapshot }: World, path: string, line?: number): string {
  const { owner, name } = snapshot.repository;
  const anchor = line === undefined ? '' : `#L${String(line)}`;
  return `https://github.com/${owner}/${name}/blob/${snapshot.commitSha}/${encodePath(path)}${anchor}`;
}

export function splitPath(path: string): { directory: string; name: string } {
  const slash = path.lastIndexOf('/');
  return { directory: path.slice(0, Math.max(slash, 0)), name: path.slice(slash + 1) };
}
