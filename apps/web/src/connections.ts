import type { RepositoryPath } from '@structyra/core';
import type { LensId } from './lenses.js';
import type { Place, World } from './world.js';

const OUTGOING = '#6fc2ae';
const INCOMING = '#ece5d6';
const CYCLE = '#ee7f63';

/** Lines that look the same, drawn together. */
export interface Connections {
  readonly key: string;
  readonly color: string;
  /** Not every reference in it is verified. */
  readonly dashed: boolean;
  readonly pairs: readonly (readonly [Place, Place])[];
}

function split(
  name: string,
  color: string,
  world: World,
  lines: readonly { from: RepositoryPath; to: RepositoryPath | undefined; isCertain: boolean }[],
): Connections[] {
  return [false, true].map((dashed) => ({
    key: `${name}-${dashed ? 'dashed' : 'solid'}`,
    color,
    dashed,
    pairs: lines
      .filter(({ isCertain }) => isCertain !== dashed)
      .flatMap(({ from, to }) => {
        const start = world.places.get(from);
        const end = to && world.places.get(to);
        return start && end ? [[start, end] as const] : [];
      }),
  }));
}

/** What the selected file uses and is used by, or its shortest cycle when looking at cycles. */
export function createConnections(
  world: World,
  selected: RepositoryPath | undefined,
  lens: LensId,
): Connections[] {
  if (selected === undefined) return [];
  const collect = (direction: 'outgoing' | 'incoming', color: string): Connections[] => {
    // One line per pair of files. A verified reference outranks a weaker one.
    const certain = new Map<RepositoryPath, boolean>();
    for (const { status, targets, from } of world.dependencies[direction](selected)) {
      for (const path of direction === 'outgoing' ? targets : [from]) {
        if (path === selected) continue;
        certain.set(path, status === 'verified' || (certain.get(path) ?? false));
      }
    }
    const lines = [...certain].map(([to, isCertain]) => ({ from: selected, to, isCertain }));
    return split(direction, color, world, lines);
  };
  const connections =
    lens === 'cycles' && world.cycles.groupOf(selected) !== undefined
      ? split(
          'cycle',
          CYCLE,
          world,
          world.cycles.shortestThrough(selected).map(({ from, targets: [to], status }) => ({
            from,
            to,
            isCertain: status === 'verified',
          })),
        )
      : [...collect('incoming', INCOMING), ...collect('outgoing', OUTGOING)];
  return connections.filter(({ pairs }) => pairs.length > 0);
}
