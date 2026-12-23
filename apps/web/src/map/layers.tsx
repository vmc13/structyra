import type { Rect } from '@structyra/city-engine';
import { memo, useMemo } from 'react';
import { createConnections } from '../connections.js';
import { createDimming, useExplored } from '../game.js';
import { LENSES, TREE_COLOR } from '../lenses.js';
import { useView } from '../store.js';
import { relatedFiles, type Place, type World } from '../world.js';

const box = ({ x, z, width, depth }: Rect): string => {
  const right = x + width / 2;
  return `M${String(x - width / 2)} ${String(z - depth / 2)}H${String(right)}v${String(depth)}h${String(-width)}z`;
};

const square = ({ x, z, size }: Place): string => box({ x, z, width: size, depth: size });

const disc = ({ x, z, size }: Place): string => {
  const radius = String(size * 0.4);
  const across = String(size * 0.8);
  return `M${String(x - size * 0.4)} ${String(z)}a${radius} ${radius} 0 1 0 ${across} 0a${radius} ${radius} 0 1 0 -${across} 0z`;
};

const ROAD = '#2b383b';

/**
 * Directories and the streets between them, from the root down. Each street is painted as a full box
 * with its block on top, which is much quicker to draw than thousands of rings.
 */
export const Ground = memo(function Ground({ world }: { world: World }) {
  const levels = useMemo(() => {
    const { districts, streets } = world.city;
    const streetsAt = Map.groupBy(streets, ({ elevation }) => elevation);
    // Districts of one level share their elevation, and parents come before their children.
    return [...Map.groupBy(districts, ({ elevation }) => elevation)]
      .map(([elevation, members]) => {
        const roads = streetsAt.get(elevation) ?? [];
        return {
          elevation,
          color: `color-mix(in srgb, #4b6a5c ${String(Math.min((members[0]?.level ?? 0) / 6, 1) * 100)}%, #1e302b)`,
          plates: members.map(({ plate }) => box(plate)).join(''),
          roads: roads
            .map(({ block, width }) =>
              box({ ...block, width: block.width + width * 2, depth: block.depth + width * 2 }),
            )
            .join(''),
          blocks: roads.map(({ block }) => box(block)).join(''),
        };
      })
      .sort((a, b) => a.elevation - b.elevation);
  }, [world]);
  return levels.map(({ elevation, color, plates, roads, blocks }) => (
    <g key={elevation}>
      <path d={plates} fill={color} />
      <path d={roads} fill={ROAD} />
      <path d={blocks} fill={color} />
    </g>
  ));
});

/** One shape for all files of the same colour, so that large cities stay quick to draw. */
export const Files = memo(function Files({ world }: { world: World }) {
  const selected = useView((view) => view.selected);
  const lens = useView((view) => view.lens);
  const explored = useExplored();
  const shapes = useMemo(() => {
    const isBehind = createDimming(relatedFiles(world, selected, lens === 'cycles'), explored);
    const paths = new Map<string, { color: string; isDimmed: boolean; parts: string[] }>();
    const add = (place: Place, color: string, part: string): void => {
      const isDimmed = isBehind(place.path);
      const key = `${color} ${String(isDimmed)}`;
      const shape = paths.get(key) ?? { color, isDimmed, parts: [] };
      shape.parts.push(part);
      paths.set(key, shape);
    };
    for (const tree of world.city.trees) add(tree, TREE_COLOR, disc(tree));
    for (const building of world.city.buildings) {
      const file = world.files.get(building.path);
      if (file) add(building, LENSES[lens].colorOf(file, world), square(building));
    }
    return [...paths].map(([key, { parts, ...style }]) => ({ key, ...style, d: parts.join('') }));
  }, [world, selected, lens, explored]);
  return shapes.map(({ key, color, isDimmed, d }) => (
    <path key={key} d={d} fill={color} opacity={isDimmed ? 0.2 : 1} />
  ));
});

const curve = ([from, to]: readonly [Place, Place]): string => {
  const middleX = (from.x + to.x) / 2 + (to.z - from.z) * 0.12;
  const middleZ = (from.z + to.z) / 2 - (to.x - from.x) * 0.12;
  return `M${String(from.x)} ${String(from.z)}Q${String(middleX)} ${String(middleZ)} ${String(to.x)} ${String(to.z)}`;
};

export const Lines = memo(function Lines({ world }: { world: World }) {
  const selected = useView((view) => view.selected);
  const lens = useView((view) => view.lens);
  const connections = useMemo(
    () => createConnections(world, selected, lens),
    [world, selected, lens],
  );
  return connections.map(({ key, color, dashed, pairs }) => {
    const d = pairs.map(curve).join('');
    const shared = { d, fill: 'none', vectorEffect: 'non-scaling-stroke' } as const;
    return (
      <g key={key}>
        {/* A dark edge keeps lines visible over files of a similar colour. */}
        <path {...shared} stroke="var(--color-ground)" strokeWidth={4.5} opacity={0.7} />
        <path
          {...shared}
          stroke={color}
          strokeWidth={2}
          strokeDasharray={dashed ? '6 5' : undefined}
        />
      </g>
    );
  });
});

/** The file under the pointer and the selected one. */
export function Highlights({ world }: { world: World }) {
  const hovered = useView((view) => view.hovered);
  const selected = useView((view) => view.selected);
  const over = hovered && world.places.get(hovered);
  const chosen = selected && world.places.get(selected);
  return (
    <>
      {chosen && (
        <path
          d={square(chosen)}
          fill="var(--color-signal)"
          stroke="var(--color-signal)"
          strokeWidth={6}
          vectorEffect="non-scaling-stroke"
        />
      )}
      {over && (
        <path
          d={square(over)}
          fill="none"
          stroke="var(--color-text)"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      )}
    </>
  );
}
