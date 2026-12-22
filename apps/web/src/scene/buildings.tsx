import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { BoxGeometry, BufferAttribute, Color, Matrix4, type InstancedMesh } from 'three';
import { LENSES } from '../lenses.js';
import { useView } from '../store.js';
import type { World } from '../world.js';
import { prefersReducedMotion } from './motion.js';

const DIMMED = new Color('#1d292b');
const HOVERED = new Color('#ffffff');
const SELECTED = '#e8b04a';
const RISE_SECONDS = 1.1;

/** A unit box standing on the ground, darker at its foot so that buildings sit in the model. */
function createBuildingGeometry(): BoxGeometry {
  const geometry = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const position = geometry.getAttribute('position');
  const shades = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    shades.fill(position.getY(index) > 0.5 ? 1 : 0.5, index * 3, index * 3 + 3);
  }
  geometry.setAttribute('color', new BufferAttribute(shades, 3));
  return geometry;
}

export function Buildings({ world }: { world: World }) {
  const mesh = useRef<InstancedMesh>(null);
  const risen = useRef(0);
  const geometry = useMemo(() => createBuildingGeometry(), []);
  const invalidate = useThree((state) => state.invalidate);
  const { buildings } = world.city;
  const lens = useView((view) => view.lens);
  const selected = useView((view) => view.selected);
  const hovered = useView((view) => view.hovered);
  const { select, hover } = useView.getState();

  useLayoutEffect(() => {
    const current = mesh.current;
    if (current === null) return;
    const matrix = new Matrix4();
    buildings.forEach(({ x, z, elevation, size, height }, index) => {
      matrix.makeScale(size, height, size).setPosition(x, elevation, z);
      current.setMatrixAt(index, matrix);
    });
    current.instanceMatrix.needsUpdate = true;
    current.computeBoundingSphere();
    risen.current = prefersReducedMotion() ? 1 : 0;
    current.scale.y = Math.max(risen.current, 0.001);
  }, [buildings]);

  // Files related to the selection keep their colour and everything else steps back.
  const related = useMemo(() => {
    if (selected === undefined) return undefined;
    const { dependencies } = world;
    return new Set([
      selected,
      ...dependencies.outgoing(selected).flatMap(({ targets }) => targets),
      ...dependencies.incoming(selected).map(({ from }) => from),
    ]);
  }, [world, selected]);

  useEffect(() => {
    const current = mesh.current;
    if (current === null) return;
    const color = new Color();
    buildings.forEach(({ path }, index) => {
      const file = world.files.get(path);
      if (file === undefined) return;
      color.set(path === selected ? SELECTED : LENSES[lens].colorOf(file, world));
      if (related?.has(path) === false) color.lerp(DIMMED, 0.86);
      if (path === hovered) color.lerp(HOVERED, 0.35);
      current.setColorAt(index, color);
    });
    if (current.instanceColor !== null) current.instanceColor.needsUpdate = true;
    invalidate();
  }, [buildings, world, lens, selected, hovered, related, invalidate]);

  // The city is built once when it opens.
  useFrame(({ gl }, delta) => {
    const current = mesh.current;
    if (current === null || risen.current >= 1) return;
    risen.current = Math.min(risen.current + Math.min(delta, 0.05) / RISE_SECONDS, 1);
    current.scale.y = Math.max(1 - (1 - risen.current) ** 3, 0.001);
    gl.shadowMap.needsUpdate = true;
    invalidate();
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, undefined, buildings.length]}
      castShadow
      receiveShadow
      onPointerMove={(event) => {
        event.stopPropagation();
        const path = event.instanceId === undefined ? undefined : buildings[event.instanceId]?.path;
        if (path !== useView.getState().hovered) hover(path);
      }}
      onPointerOut={() => {
        hover(undefined);
      }}
      onClick={(event) => {
        event.stopPropagation();
        // Releasing the button after dragging the camera is not a click on a building.
        if (event.delta > 4 || event.instanceId === undefined) return;
        select(buildings[event.instanceId]?.path);
      }}
    >
      <meshLambertMaterial vertexColors />
    </instancedMesh>
  );
}
