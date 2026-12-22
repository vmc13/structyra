import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, type RefObject } from 'react';
import { Vector3 } from 'three';
import { hide, labelledDistricts, placeLabels, showAt } from '../district-labels.js';
import { useView } from '../store.js';
import { splitPath, type Place, type World } from '../world.js';

const hoveredPlace = (world: World): Place | undefined => {
  const { hovered } = useView.getState();
  return hovered && world.places.get(hovered);
};

/** Plain HTML above the canvas, positioned by `LabelProjector` on each drawn frame. */
export function LabelLayer({
  world,
  ref,
}: {
  world: World;
  ref: RefObject<HTMLDivElement | null>;
}) {
  const hovered = useView((view) => view.hovered);
  const tip = hovered === undefined ? undefined : splitPath(hovered);
  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden *:absolute *:top-0 *:left-0 *:whitespace-nowrap"
    >
      {labelledDistricts(world).map(({ path }) => (
        <span key={path} className="invisible rounded-xs bg-ground/85 px-1.5 py-0.5 text-xs">
          {splitPath(path).name}
        </span>
      ))}
      <div className="invisible rounded-xs bg-text px-2 py-1 text-ground">
        <div className="font-semibold">{tip?.name}</div>
        <div className="text-xs">{tip?.directory}</div>
      </div>
    </div>
  );
}

export function LabelProjector({
  world,
  layerRef,
}: {
  world: World;
  layerRef: RefObject<HTMLDivElement | null>;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const hovered = useView((view) => view.hovered);
  const point = useRef(new Vector3());
  useEffect(() => {
    invalidate();
  }, [hovered, invalidate]);

  useFrame(({ camera, size }) => {
    const elements = layerRef.current?.children;
    if (elements === undefined) return;
    const project = (x: number, y: number, z: number): { x: number; y: number } | undefined => {
      const { current } = point;
      current.set(x, y, z).project(camera);
      if (Math.abs(current.x) > 1 || Math.abs(current.y) > 1 || current.z > 1) return undefined;
      return { x: ((current.x + 1) / 2) * size.width, y: ((1 - current.y) / 2) * size.height };
    };
    placeLabels(
      labelledDistricts(world).map(({ plate, elevation }, index) => ({
        element: elements[index] as HTMLElement,
        spot: project(plate.x, elevation, plate.z + plate.depth / 2),
      })),
    );

    const tip = elements[elements.length - 1] as HTMLElement;
    const building = hoveredPlace(world);
    const roof = building && project(building.x, building.elevation + building.height, building.z);
    if (roof === undefined) hide(tip);
    else {
      const x = Math.min(Math.max(roof.x - tip.offsetWidth / 2, 4), size.width - tip.offsetWidth);
      showAt(tip, x, Math.max(roof.y - tip.offsetHeight - 10, 4));
    }
  });
  return null;
}
