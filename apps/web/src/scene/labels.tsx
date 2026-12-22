import type { Building, District } from '@structyra/city-engine';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, type RefObject } from 'react';
import { Vector3 } from 'three';
import { useView } from '../store.js';
import { splitPath, type World } from '../world.js';

const MAX_LABELS = 16;
const LABEL_GAP = 6;

const labelledDistricts = (world: World): readonly District[] =>
  world.city.districts
    .filter(({ level }) => level > 0 && level <= 4)
    .sort((a, b) => b.fileCount - a.fileCount)
    .slice(0, MAX_LABELS);

const hoveredBuilding = (world: World): Building | undefined => {
  const { hovered } = useView.getState();
  return hovered && world.buildings.get(hovered);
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
    const show = (element: HTMLElement, x: number, y: number): void => {
      element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      element.style.visibility = 'visible';
    };

    const hide = (element: HTMLElement): void => {
      element.style.visibility = 'hidden';
    };

    // Larger districts come first, so they keep their label when two would collide.
    const taken: { x: number; y: number; width: number; height: number }[] = [];
    labelledDistricts(world).forEach(({ plate, elevation }, index) => {
      const element = elements[index] as HTMLElement;
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      const spot = project(plate.x, elevation, plate.z + plate.depth / 2);
      const box = spot && { x: spot.x - width / 2, y: spot.y - height / 2, width, height };
      const isFree =
        box !== undefined &&
        taken.every(
          (other) =>
            box.x > other.x + other.width + LABEL_GAP ||
            other.x > box.x + box.width + LABEL_GAP ||
            box.y > other.y + other.height + LABEL_GAP ||
            other.y > box.y + box.height + LABEL_GAP,
        );
      if (isFree) {
        taken.push(box);
        show(element, box.x, box.y);
      } else hide(element);
    });

    const tip = elements[elements.length - 1] as HTMLElement;
    const building = hoveredBuilding(world);
    const roof = building && project(building.x, building.elevation + building.height, building.z);
    if (roof === undefined) hide(tip);
    else {
      const x = Math.min(Math.max(roof.x - tip.offsetWidth / 2, 4), size.width - tip.offsetWidth);
      show(tip, x, Math.max(roof.y - tip.offsetHeight - 10, 4));
    }
  });
  return null;
}
