import { compareCodeUnits, type FileAnalysis, type RepositoryPath } from '@structyra/core';
import {
  BLOCK_MAX_LINES,
  HOUSE_MAX_LINES,
  LAYOUT_VERSION,
  type Building,
  type BuildingKind,
  type City,
  type District,
  type Street,
  type Tree,
} from './city.js';
import { pack, type Packing, type Size } from './pack.js';

const PLOT_GAP = 0.8;
const MARGIN = 0.9;
const TREE_SIZE = 0.9;
const TREE_HEIGHT = 1.3;
const TERRACE_HEIGHT = 0.35;

interface Directory {
  readonly path: string;
  readonly files: FileAnalysis[];
  readonly otherFiles: RepositoryPath[];
  readonly children: Map<string, Directory>;
}

interface Plot extends Size {
  readonly path: RepositoryPath;
  /** Absent for a tree. */
  readonly file?: FileAnalysis;
}

/** A directory laid out on its own, with its corner at the origin. */
interface Block extends Size {
  readonly path: string;
  readonly fileCount: number;
  /** Zero when there is nothing to separate. */
  readonly street: number;
  /** Free ground inside the edge of the plate. */
  readonly margin: number;
  readonly contents: Packing<Block | Yard>;
}

/** The files that sit directly in a directory, kept together. */
interface Yard extends Size {
  readonly plots: Packing<Plot>['placed'];
}

function footprint(file: FileAnalysis): number {
  return Math.min(1.4 + 0.45 * Math.sqrt(file.syntax?.symbols.length ?? 0), 6);
}

function buildingHeight(file: FileAnalysis): number {
  return 0.4 + 0.42 * Math.sqrt(file.codeLines);
}

function buildingKind({ codeLines }: FileAnalysis): BuildingKind {
  if (codeLines <= HOUSE_MAX_LINES) return 'house';
  return codeLines <= BLOCK_MAX_LINES ? 'block' : 'tower';
}

/** Streets get narrower as directories nest. */
function streetWidth(level: number): number {
  return Math.max(3.4 - level * 0.65, 0.9);
}

function buildDirectories(
  files: readonly FileAnalysis[],
  otherFiles: readonly RepositoryPath[],
): Directory {
  const root: Directory = { path: '', files: [], otherFiles: [], children: new Map() };
  const directoryOf = (filePath: RepositoryPath): Directory => {
    let directory = root;
    for (const name of filePath.split('/').slice(0, -1)) {
      let child = directory.children.get(name);
      if (child === undefined) {
        const path = directory.path === '' ? name : `${directory.path}/${name}`;
        child = { path, files: [], otherFiles: [], children: new Map() };
        directory.children.set(name, child);
      }
      directory = child;
    }
    return directory;
  };
  for (const file of files) directoryOf(file.path).files.push(file);
  for (const path of otherFiles) directoryOf(path).otherFiles.push(path);
  return root;
}

function layOut(directory: Directory, level: number): Block {
  const byPath = (a: { path: string }, b: { path: string }): number =>
    compareCodeUnits(a.path, b.path);
  const buildings = directory.files.toSorted(byPath).map((file): Plot => {
    const size = footprint(file);
    return { path: file.path, file, width: size, depth: size };
  });
  const trees = directory.otherFiles
    .toSorted(compareCodeUnits)
    .map((path): Plot => ({ path, width: TREE_SIZE, depth: TREE_SIZE }));
  // Trees come last, so they fill the ground that buildings leave free.
  const plots = [...buildings, ...trees];
  const { placed, width, depth } = pack(plots, PLOT_GAP);
  const yard: Yard[] = plots.length === 0 ? [] : [{ plots: placed, width, depth }];
  const children = [...directory.children.values()]
    .sort(byPath)
    .map((child) => layOut(child, level + 1));

  const items: (Block | Yard)[] = [...yard, ...children];
  const street = items.length > 1 ? streetWidth(level) : 0;
  const margin = Math.max(street, MARGIN);
  const contents = pack(items, street);
  return {
    path: directory.path,
    fileCount: buildings.length + children.reduce((sum, { fileCount }) => sum + fileCount, 0),
    street,
    margin,
    contents,
    width: contents.width + 2 * margin,
    depth: contents.depth + 2 * margin,
  };
}

/** Lays out one snapshot. The result depends only on the files, never on their order. */
export function createCity(
  files: readonly FileAnalysis[],
  otherFiles: readonly RepositoryPath[] = [],
): City {
  const buildings: Building[] = [];
  const trees: Tree[] = [];
  const streets: Street[] = [];
  const districts: District[] = [];

  const place = (block: Block, left: number, back: number, level: number): void => {
    const { path, width, depth, fileCount, street, margin } = block;
    const elevation = level * TERRACE_HEIGHT;
    districts.push({
      path,
      level,
      elevation,
      plate: { x: left + width / 2, z: back + depth / 2, width, depth },
      fileCount,
    });
    for (const { item, x, z } of block.contents.placed) {
      const itemLeft = left + margin + x;
      const itemBack = back + margin + z;
      if (street > 0) {
        const { width: itemWidth, depth: itemDepth } = item;
        streets.push({
          ...('contents' in item
            ? { path: item.path, surrounds: 'directory' }
            : { path, surrounds: 'files' }),
          block: {
            x: itemLeft + itemWidth / 2,
            z: itemBack + itemDepth / 2,
            width: itemWidth,
            depth: itemDepth,
          },
          width: street,
          elevation,
        });
      }
      if ('contents' in item) {
        place(item, itemLeft, itemBack, level + 1);
        continue;
      }
      for (const plot of item.plots) {
        const { path: filePath, file, width: size } = plot.item;
        const spot = {
          path: filePath,
          x: itemLeft + plot.x + size / 2,
          z: itemBack + plot.z + size / 2,
          elevation,
          size,
        };
        if (file === undefined) trees.push({ ...spot, height: TREE_HEIGHT });
        else buildings.push({ ...spot, kind: buildingKind(file), height: buildingHeight(file) });
      }
    }
  };

  const root = layOut(buildDirectories(files, otherFiles), 0);
  place(root, -root.width / 2, -root.depth / 2, 0);
  return {
    layoutVersion: LAYOUT_VERSION,
    buildings,
    trees,
    streets,
    districts,
    width: root.width,
    depth: root.depth,
  };
}
