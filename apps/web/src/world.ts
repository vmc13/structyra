import { createCity, type Building, type City } from '@structyra/city-engine';
import type { FileAnalysis, RepositoryPath, Snapshot } from '@structyra/core';
import { createDependencyIndex, type DependencyIndex } from '@structyra/graph-engine';

/** Everything the interface needs to show one snapshot. */
export interface World {
  readonly snapshot: Snapshot;
  readonly city: City;
  readonly dependencies: DependencyIndex;
  readonly files: ReadonlyMap<RepositoryPath, FileAnalysis>;
  readonly buildings: ReadonlyMap<RepositoryPath, Building>;
}

export function createWorld(snapshot: Snapshot): World {
  const city = createCity(snapshot.files);
  return {
    snapshot,
    city,
    dependencies: createDependencyIndex(snapshot.dependencies),
    files: new Map(snapshot.files.map((file) => [file.path, file])),
    buildings: new Map(city.buildings.map((building) => [building.path, building])),
  };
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
