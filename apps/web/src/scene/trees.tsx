import { useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Color, ConeGeometry, CylinderGeometry, Matrix4, type InstancedMesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createDimming, useExplored } from '../game.js';
import { TREE_COLOR } from '../lenses.js';
import { useView } from '../store.js';
import { relatedFiles, type World } from '../world.js';
import { DIMMED, HOVERED, pointerHandlers, SELECTED } from './selection.js';

/** One unit tall, like the buildings. */
function createTreeGeometry() {
  return mergeGeometries([
    new CylinderGeometry(0.07, 0.09, 0.3, 5).translate(0, 0.15, 0),
    new ConeGeometry(0.5, 0.5, 7).translate(0, 0.45, 0),
    new ConeGeometry(0.36, 0.42, 7).translate(0, 0.79, 0),
  ]);
}

/** Files that are not code. */
export function Trees({ world }: { world: World }) {
  const mesh = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  const geometry = useMemo(() => createTreeGeometry(), []);
  const selected = useView((view) => view.selected);
  const lens = useView((view) => view.lens);
  const hovered = useView((view) => view.hovered);
  const explored = useExplored();
  const isBehind = useMemo(
    () => createDimming(relatedFiles(world, selected, lens === 'cycles'), explored),
    [world, selected, lens, explored],
  );
  const { trees } = world.city;

  useLayoutEffect(() => {
    const current = mesh.current;
    if (current === null) return;
    const matrix = new Matrix4();
    const scale = new Matrix4();
    trees.forEach(({ x, z, elevation, size, height }, index) => {
      // Turned by position, so that a row of trees does not look stamped.
      matrix.makeRotationY(x * 1.7 + z * 2.9).multiply(scale.makeScale(size, height, size));
      current.setMatrixAt(index, matrix.setPosition(x, elevation, z));
    });
    current.instanceMatrix.needsUpdate = true;
    current.computeBoundingSphere();
  }, [trees]);

  useEffect(() => {
    const current = mesh.current;
    if (current === null) return;
    const color = new Color();
    trees.forEach(({ path }, index) => {
      color.set(path === selected ? SELECTED : TREE_COLOR);
      if (isBehind(path)) color.lerp(DIMMED, 0.8);
      if (path === hovered) color.lerp(HOVERED, 0.35);
      current.setColorAt(index, color);
    });
    if (current.instanceColor !== null) current.instanceColor.needsUpdate = true;
    invalidate();
  }, [trees, selected, hovered, isBehind, invalidate]);

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, undefined, trees.length]}
      castShadow
      receiveShadow
      {...pointerHandlers(trees)}
    >
      <meshLambertMaterial flatShading />
    </instancedMesh>
  );
}
