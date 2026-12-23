import type { City, Rect } from '@structyra/city-engine';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Matrix4, type InstancedMesh } from 'three';
import { DRAW_ORDER } from './draw-order.js';

const PLATE_LOW = new Color('#272b40');
const PLATE_HIGH = new Color('#50557a');
const PLATE_THICKNESS = 0.35;

interface Slab {
  readonly rect: Rect;
  readonly top: number;
  readonly color: Color;
}

function Slabs({ slabs }: { slabs: readonly Slab[] }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const current = mesh.current;
    if (current === null) return;
    const matrix = new Matrix4();
    slabs.forEach(({ rect, top, color }, index) => {
      matrix
        .makeScale(rect.width, PLATE_THICKNESS, rect.depth)
        .setPosition(rect.x, top - PLATE_THICKNESS / 2, rect.z);
      current.setMatrixAt(index, matrix);
      current.setColorAt(index, color);
    });
    current.instanceMatrix.needsUpdate = true;
    if (current.instanceColor !== null) current.instanceColor.needsUpdate = true;
    current.computeBoundingSphere();
  }, [slabs]);
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, slabs.length]}
      receiveShadow
      renderOrder={DRAW_ORDER.plates}
    >
      <boxGeometry />
      <meshLambertMaterial />
    </instancedMesh>
  );
}

/** Directories as stacked plates, like the layers of an architect's model. */
export function Districts({ city }: { city: City }) {
  const slabs = useMemo(
    () =>
      // Children before parents: the upper plates hide most of the lower ones.
      city.districts.toReversed().map(({ plate, level, elevation }): Slab => ({
        rect: plate,
        top: elevation,
        color: PLATE_LOW.clone().lerp(PLATE_HIGH, Math.min(level / 6, 1)),
      })),
    [city],
  );
  return <Slabs slabs={slabs} />;
}
