import type { Building } from '@structyra/city-engine';
import type { RepositoryPath } from '@structyra/core';
import { Line } from '@react-three/drei';
import { useMemo } from 'react';
import { QuadraticBezierCurve3, Vector3 } from 'three';
import { useView } from '../store.js';
import type { World } from '../world.js';

const SEGMENTS = 20;
const OUTGOING = '#6fc2ae';
const INCOMING = '#ece5d6';

/** An arc between two roofs, as pairs of points. */
function arc(from: Building, to: Building): Vector3[] {
  const start = new Vector3(from.x, from.elevation + from.height, from.z);
  const end = new Vector3(to.x, to.elevation + to.height, to.z);
  const middle = start.clone().lerp(end, 0.5);
  middle.y = Math.max(start.y, end.y) + start.distanceTo(end) * 0.35;
  const points = new QuadraticBezierCurve3(start, middle, end).getPoints(SEGMENTS);
  return points.slice(1).flatMap((point, index) => [points[index] ?? point, point]);
}

interface Bundle {
  readonly key: string;
  readonly color: string;
  readonly dashed: boolean;
  readonly points: Vector3[];
}

function createBundles(world: World, selected: RepositoryPath): Bundle[] {
  const origin = world.buildings.get(selected);
  if (origin === undefined) return [];

  const collect = (direction: 'outgoing' | 'incoming', color: string): Bundle[] => {
    // One line per pair of files. A verified reference outranks a weaker one.
    const certain = new Map<RepositoryPath, boolean>();
    for (const { status, targets, from } of world.dependencies[direction](selected)) {
      for (const path of direction === 'outgoing' ? targets : [from]) {
        if (path === selected) continue;
        certain.set(path, status === 'verified' || (certain.get(path) ?? false));
      }
    }
    return [false, true].map((dashed) => ({
      key: `${direction}-${dashed ? 'dashed' : 'solid'}`,
      color,
      dashed,
      points: [...certain]
        .filter(([, isCertain]) => isCertain !== dashed)
        .flatMap(([path]) => {
          const other = world.buildings.get(path);
          return other === undefined ? [] : arc(origin, other);
        }),
    }));
  };
  return [...collect('incoming', INCOMING), ...collect('outgoing', OUTGOING)].filter(
    ({ points }) => points.length > 0,
  );
}

export function DependencyLines({ world }: { world: World }) {
  const selected = useView((view) => view.selected);
  const bundles = useMemo(
    () => (selected === undefined ? [] : createBundles(world, selected)),
    [world, selected],
  );
  return bundles.map(({ key, color, dashed, points }) => (
    <Line
      // Line geometry cannot grow in place, so each selection gets its own.
      key={`${selected ?? ''}:${key}`}
      points={points}
      segments
      color={color}
      lineWidth={1.6}
      dashed={dashed}
      dashSize={1.2}
      gapSize={0.9}
      transparent
      opacity={0.85}
    />
  ));
}
