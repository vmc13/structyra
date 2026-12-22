import type { FileAnalysis, RepositoryPath } from '@structyra/core';
import { describe, expect, it } from 'vitest';
import { createCity, type Rect } from './index.js';

const file = (path: string, codeLines = 100, symbolCount = 3): FileAnalysis => ({
  path: path as RepositoryPath,
  language: 'TypeScript',
  codeLines,
  syntax: {
    complexity: 1,
    hasErrors: false,
    symbols: Array.from({ length: symbolCount }, (_, index) => ({
      name: String(index),
      kind: 'function' as const,
      line: 1,
      endLine: 1,
      complexity: 1,
    })),
  },
});

/** Varied sizes and nesting without randomness, so that failures can be reproduced. */
const sample = Array.from({ length: 400 }, (_, i) => {
  const folders = [`pkg-${String(i % 7)}`, `area-${String(i % 5)}`, `deep-${String(i % 3)}`];
  const directory = folders.slice(0, i % 4).join('/');
  const name = `file-${String(i)}.ts`;
  return file(directory === '' ? name : `${directory}/${name}`, (i * 37) % 2000, (i * 13) % 90);
});

/** Some directories hold only files like these. */
const others = Array.from(
  { length: 120 },
  (_, i) =>
    `${i % 3 === 0 ? 'docs' : `pkg-${String(i % 7)}`}/note-${String(i)}.md` as RepositoryPath,
);

const overlap = (a: Rect, b: Rect): boolean =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 - 1e-6 &&
  Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 - 1e-6;

const contains = (outer: Rect, inner: Rect): boolean =>
  Math.abs(outer.x - inner.x) <= (outer.width - inner.width) / 2 + 1e-6 &&
  Math.abs(outer.z - inner.z) <= (outer.depth - inner.depth) / 2 + 1e-6;

describe('createCity', () => {
  const city = createCity(sample, others);
  const plots = [...city.buildings, ...city.trees].map(({ path, x, z, size }) => ({
    path,
    rect: { x, z, width: size, depth: size },
  }));

  it('gives every file one building or tree and never overlaps buildings or sibling plates', () => {
    expect(plots).toHaveLength(sample.length + others.length);
    const parentOf = (path: string): string => path.slice(0, Math.max(path.lastIndexOf('/'), 0));
    const siblings = Map.groupBy(
      [...plots, ...city.districts.map(({ path, plate }) => ({ path, rect: plate }))].filter(
        ({ path }) => path !== '',
      ),
      ({ path }) => parentOf(path),
    );
    const collisions = [...siblings.values()].flatMap((group) =>
      group.flatMap((a, index) => group.slice(index + 1).filter((b) => overlap(a.rect, b.rect))),
    );
    expect(collisions).toEqual([]);
  });

  it('keeps files and subdirectories inside the plate of their directory', () => {
    const plates = new Map(city.districts.map(({ path, plate }) => [path, plate]));
    const parentOf = (path: string): string => path.slice(0, Math.max(path.lastIndexOf('/'), 0));
    const children = [
      ...plots,
      ...city.districts.filter(({ path }) => path !== '').map((d) => ({ ...d, rect: d.plate })),
    ];
    const outside = children.filter(({ path, rect }) => {
      const plate = plates.get(parentOf(path));
      return plate === undefined || !contains(plate, rect);
    });
    expect(outside).toEqual([]);
  });

  it('keeps every street on a plate and out of the blocks next to it', () => {
    const outside = city.streets.filter(({ block, width, elevation }) => {
      const road = { ...block, width: block.width + 2 * width, depth: block.depth + 2 * width };
      return !city.districts.some((d) => d.elevation === elevation && contains(d.plate, road));
    });
    expect(outside).toEqual([]);

    const halves = city.streets.map(({ block, width, elevation }) => ({
      elevation,
      rect: { ...block, width: block.width + width, depth: block.depth + width },
    }));
    const collisions = halves.flatMap((a, index) =>
      halves.slice(index + 1).filter((b) => a.elevation === b.elevation && overlap(a.rect, b.rect)),
    );
    expect(collisions).toEqual([]);
  });

  it('does not depend on the order of the files', () => {
    expect(JSON.stringify(createCity(sample.toReversed(), others.toReversed()))).toBe(
      JSON.stringify(city),
    );
  });

  it('makes longer files taller and richer files wider', () => {
    const [small, tall, wide] = createCity([
      file('a.ts', 10, 1),
      file('b.ts', 1000, 1),
      file('c.ts', 10, 40),
    ]).buildings;
    expect(tall?.height).toBeGreaterThan(small?.height ?? Infinity);
    expect(tall?.size).toBe(small?.size);
    expect(wide?.size).toBeGreaterThan(small?.size ?? Infinity);
  });

  it('accepts an empty repository', () => {
    expect(createCity([])).toMatchObject({ buildings: [], districts: [{ path: '' }] });
  });

  it('shapes buildings by lines of code, including the limits', () => {
    const lines = [0, 60, 61, 400, 401];
    const { buildings } = createCity(lines.map((count) => file(`${String(count)}.ts`, count)));
    const kinds = new Map(buildings.map(({ path, kind }) => [path as string, kind]));
    expect(lines.map((count) => kinds.get(`${String(count)}.ts`))).toEqual([
      'house',
      'house',
      'block',
      'block',
      'tower',
    ]);
  });
});
