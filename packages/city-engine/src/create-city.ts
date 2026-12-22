import { compareCodeUnits, type FileAnalysis } from '@structyra/core';
import {
  BLOCK_MAX_LINES,
  HOUSE_MAX_LINES,
  LAYOUT_VERSION,
  type Building,
  type BuildingKind,
  type City,
  type District,
} from './city.js';
import { pack, type Packing, type Size } from './pack.js';

const PLOT_GAP = 0.8;
const MARGIN = 0.9;
const TERRACE_HEIGHT = 0.35;

interface Directory {
  readonly path: string;
  readonly files: FileAnalysis[];
  readonly children: Map<string, Directory>;
}

interface Plot extends Size {
  readonly file: FileAnalysis;
}

/** A directory laid out on its own, with its corner at the origin. */
interface Block extends Size {
  readonly path: string;
  readonly fileCount: number;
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

function buildTree(files: readonly FileAnalysis[]): Directory {
  const root: Directory = { path: '', files: [], children: new Map() };
  for (const file of files) {
    let directory = root;
    for (const name of file.path.split('/').slice(0, -1)) {
      let child = directory.children.get(name);
      if (child === undefined) {
        const path = directory.path === '' ? name : `${directory.path}/${name}`;
        child = { path, files: [], children: new Map() };
        directory.children.set(name, child);
      }
      directory = child;
    }
    directory.files.push(file);
  }
  return root;
}

function layOut(directory: Directory, level: number): Block {
  const byPath = (a: { path: string }, b: { path: string }): number =>
    compareCodeUnits(a.path, b.path);
  const plots = directory.files.toSorted(byPath).map((file): Plot => {
    const size = footprint(file);
    return { file, width: size, depth: size };
  });
  const { placed, width, depth } = pack(plots, PLOT_GAP);
  const yard: Yard[] = plots.length === 0 ? [] : [{ plots: placed, width, depth }];
  const children = [...directory.children.values()]
    .sort(byPath)
    .map((child) => layOut(child, level + 1));

  const contents = pack<Block | Yard>([...yard, ...children], streetWidth(level));
  return {
    path: directory.path,
    fileCount: plots.length + children.reduce((sum, { fileCount }) => sum + fileCount, 0),
    contents,
    width: contents.width + 2 * MARGIN,
    depth: contents.depth + 2 * MARGIN,
  };
}

/** Lays out one snapshot. The result depends only on the files, never on their order. */
export function createCity(files: readonly FileAnalysis[]): City {
  const buildings: Building[] = [];
  const districts: District[] = [];

  const place = (block: Block, left: number, back: number, level: number): void => {
    const { path, width, depth, fileCount } = block;
    const elevation = level * TERRACE_HEIGHT;
    districts.push({
      path,
      level,
      elevation,
      plate: { x: left + width / 2, z: back + depth / 2, width, depth },
      fileCount,
    });
    for (const { item, x, z } of block.contents.placed) {
      const itemLeft = left + MARGIN + x;
      const itemBack = back + MARGIN + z;
      if ('contents' in item) {
        place(item, itemLeft, itemBack, level + 1);
        continue;
      }
      for (const plot of item.plots) {
        const { file, width: size } = plot.item;
        buildings.push({
          path: file.path,
          kind: buildingKind(file),
          x: itemLeft + plot.x + size / 2,
          z: itemBack + plot.z + size / 2,
          elevation,
          size,
          height: buildingHeight(file),
        });
      }
    }
  };

  const root = layOut(buildTree(files), 0);
  place(root, -root.width / 2, -root.depth / 2, 0);
  return {
    layoutVersion: LAYOUT_VERSION,
    buildings,
    districts,
    width: root.width,
    depth: root.depth,
  };
}
