import { createCity, type City } from '@structyra/city-engine';
import type { FileAnalysis, RepositoryPath, Snapshot } from '@structyra/core';
import { createDependencyIndex, type DependencyIndex } from '@structyra/graph-engine';

/** Where a file stands: a building, or a tree when it is not code. */
export interface Place {
  readonly x: number;
  readonly z: number;
  readonly elevation: number;
  readonly height: number;
}

/** Everything the interface needs to show one snapshot. */
export interface World {
  readonly snapshot: Snapshot;
  readonly city: City;
  readonly dependencies: DependencyIndex;
  readonly files: ReadonlyMap<RepositoryPath, FileAnalysis>;
  readonly places: ReadonlyMap<RepositoryPath, Place>;
}

export function createWorld(snapshot: Snapshot): World {
  const city = createCity(snapshot.files, snapshot.otherFiles);
  return {
    snapshot,
    city,
    dependencies: createDependencyIndex(snapshot.dependencies),
    files: new Map(snapshot.files.map((file) => [file.path, file])),
    places: new Map([...city.buildings, ...city.trees].map((place) => [place.path, place])),
  };
}

/** The selected file and every file it uses or is used by. */
export function relatedFiles(
  { dependencies }: World,
  selected: RepositoryPath | undefined,
): ReadonlySet<RepositoryPath> | undefined {
  if (selected === undefined) return undefined;
  return new Set([
    selected,
    ...dependencies.outgoing(selected).flatMap(({ targets }) => targets),
    ...dependencies.incoming(selected).map(({ from }) => from),
  ]);
}

export function sourceUrl({ snapshot }: World, path: string, line?: number): string {
  const { owner, name } = snapshot.repository;
  const encoded = path.split('/').map(encodeURIComponent).join('/');
  const anchor = line === undefined ? '' : `#L${String(line)}`;
  return `https://github.com/${owner}/${name}/blob/${snapshot.commitSha}/${encoded}${anchor}`;
}

export function splitPath(path: string): { directory: string; name: string } {
  const slash = path.lastIndexOf('/');
  return { directory: path.slice(0, Math.max(slash, 0)), name: path.slice(slash + 1) };
}
