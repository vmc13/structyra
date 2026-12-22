import type { Building, BuildingKind } from '@structyra/city-engine';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  Color,
  InstancedBufferAttribute,
  Matrix4,
  type Group,
  type InstancedMesh,
  type MeshLambertMaterial,
} from 'three';
import { LENSES } from '../lenses.js';
import { useView } from '../store.js';
import type { World } from '../world.js';
import { createFacadeMaterial, createShape } from './building-shapes.js';
import { prefersReducedMotion } from './motion.js';

const DIMMED = new Color('#1d292b');
const HOVERED = new Color('#ffffff');
const SELECTED = '#e8b04a';
const RISE_SECONDS = 1.1;
/** Files used by this many others, or more, have every window that can be lit switched on. */
const BUSY = 30;

export function Buildings({ world }: { world: World }) {
  const group = useRef<Group>(null);
  const risen = useRef(0);
  const invalidate = useThree((state) => state.invalidate);
  const material = useMemo(() => createFacadeMaterial(), []);
  const { buildings } = world.city;
  const byKind = useMemo(
    () => [...Map.groupBy(buildings, ({ kind }) => kind)] as const,
    [buildings],
  );

  useLayoutEffect(() => {
    risen.current = prefersReducedMotion() ? 1 : 0;
    group.current?.scale.setY(Math.max(risen.current, 0.001));
  }, [buildings]);

  // The city is built once when it opens.
  useFrame(({ gl }, delta) => {
    if (risen.current >= 1) return;
    risen.current = Math.min(risen.current + Math.min(delta, 0.05) / RISE_SECONDS, 1);
    group.current?.scale.setY(Math.max(1 - (1 - risen.current) ** 3, 0.001));
    gl.shadowMap.needsUpdate = true;
    invalidate();
  });

  return (
    <group ref={group}>
      {byKind.map(([kind, members]) => (
        <BuildingGroup
          key={kind}
          world={world}
          kind={kind}
          buildings={members}
          material={material}
        />
      ))}
    </group>
  );
}

interface BuildingGroupProps {
  world: World;
  kind: BuildingKind;
  buildings: readonly Building[];
  material: MeshLambertMaterial;
}

/** All buildings of one shape, drawn together. */
function BuildingGroup({ world, kind, buildings, material }: BuildingGroupProps) {
  const mesh = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  const lens = useView((view) => view.lens);
  const selected = useView((view) => view.selected);
  const hovered = useView((view) => view.hovered);
  const { select, hover } = useView.getState();
  const geometry = useMemo(() => {
    const shape = createShape(kind);
    const light = new Float32Array(buildings.length);
    return shape.setAttribute('light', new InstancedBufferAttribute(light, 1));
  }, [kind, buildings]);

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
    const light = current.geometry.getAttribute('light');
    const color = new Color();
    buildings.forEach(({ path }, index) => {
      const file = world.files.get(path);
      if (file === undefined) return;
      const isDimmed = related?.has(path) === false;
      color.set(path === selected ? SELECTED : LENSES[lens].colorOf(file, world));
      if (isDimmed) color.lerp(DIMMED, 0.86);
      if (path === hovered) color.lerp(HOVERED, 0.35);
      current.setColorAt(index, color);
      const users = world.dependencies.fanIn(path);
      light.setX(index, isDimmed ? 0 : 0.9 * Math.sqrt(Math.min(users / BUSY, 1)));
    });
    light.needsUpdate = true;
    if (current.instanceColor !== null) current.instanceColor.needsUpdate = true;
    invalidate();
  }, [buildings, world, lens, selected, hovered, related, invalidate]);

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, material, buildings.length]}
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
    />
  );
}
