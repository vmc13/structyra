import { Line } from '@react-three/drei';
import { useMemo } from 'react';
import { QuadraticBezierCurve3, Vector3 } from 'three';
import { createConnections } from '../connections.js';
import { useView } from '../store.js';
import type { Place, World } from '../world.js';

const SEGMENTS = 20;

/** An arc between two roofs, as pairs of points. */
function arc(from: Place, to: Place): Vector3[] {
  const start = new Vector3(from.x, from.elevation + from.height, from.z);
  const end = new Vector3(to.x, to.elevation + to.height, to.z);
  const middle = start.clone().lerp(end, 0.5);
  middle.y = Math.max(start.y, end.y) + start.distanceTo(end) * 0.35;
  const points = new QuadraticBezierCurve3(start, middle, end).getPoints(SEGMENTS);
  return points.slice(1).flatMap((point, index) => [points[index] ?? point, point]);
}

export function DependencyLines({ world }: { world: World }) {
  const selected = useView((view) => view.selected);
  const lens = useView((view) => view.lens);
  const connections = useMemo(
    () =>
      createConnections(world, selected, lens).map(({ pairs, ...style }) => ({
        ...style,
        points: pairs.flatMap(([from, to]) => arc(from, to)),
      })),
    [world, selected, lens],
  );
  return connections.map(({ key, color, dashed, points }) => (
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
