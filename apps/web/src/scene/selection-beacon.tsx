import { Line } from '@react-three/drei';
import { useView } from '../store.js';
import type { World } from '../world.js';

/** A survey pole over the selected building, visible from anywhere in the city. */
export function SelectionBeacon({ world }: { world: World }) {
  const selected = useView((view) => view.selected);
  const building = selected && world.buildings.get(selected);
  if (!building) return null;
  const { x, z, elevation, height } = building;
  const top = elevation + height;
  return (
    <Line
      key={selected}
      points={[
        [x, top, z],
        [x, top + Math.max(world.city.width, world.city.depth) * 0.12, z],
      ]}
      color="#e8b04a"
      lineWidth={2}
    />
  );
}
