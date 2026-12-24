import { CameraControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useRef, type ComponentRef } from 'react';
import { useView } from '../store.js';
import type { World } from '../world.js';
import { Buildings } from './buildings.js';
import { DependencyLines } from './dependency-lines.js';
import { Districts } from './districts.js';
import { LabelLayer, LabelProjector } from './labels.js';
import { Landscape } from './landscape.js';
import { prefersReducedMotion } from '../motion.js';
import { SelectionBeacon } from './selection-beacon.js';
import { Streets } from './streets.js';
import { Traffic } from './traffic.js';
import { Trees } from './trees.js';

const FIELD_OF_VIEW = 40;
/** Unit vector from the city towards the opening viewpoint. */
const VIEW_DIRECTION = [0.42, 0.34, 0.841];
/** Looking slightly above the city leaves room for the horizon. Relative to the distance. */
const HORIZON_LIFT = 0.09;
/** On a tall screen the horizon would take most of the room, so the view is from higher and nearer. */
const TALL_VIEW_DIRECTION = [0.42, 0.45, 0.788];
const TALL_DISTANCE = 0.82;

function Camera({ world }: { world: World }) {
  const controls = useRef<ComponentRef<typeof CameraControls>>(null);
  const destination = useView((view) => view.destination);
  const { width, depth } = world.city;
  const span = Math.max(width, depth);
  const get = useThree((state) => state.get);
  // Read on demand: resizing the window must not move the camera.
  const getSize = useCallback(() => get().size, [get]);

  useEffect(() => {
    const camera = controls.current;
    if (camera === null) return;
    const animate = destination !== undefined && !prefersReducedMotion();
    const narrow = Math.min(1, getSize().width / getSize().height);
    const isTall = narrow < 0.75;
    const building = destination?.path && world.places.get(destination.path);
    if (building) {
      const { x, z, elevation, height } = building;
      const distance = Math.max(height * 1.6, 26);
      // The panels of a phone are at the bottom, so the building goes above the middle.
      const y = elevation + height / 2 - (isTall ? distance * 0.1 : 0);
      const [offsetX, offsetY, offsetZ] = [distance * 0.55, distance * 0.75, distance * 0.85];
      void camera.setLookAt(x + offsetX, y + offsetY, z + offsetZ, x, y, z, animate);
    } else {
      // Far enough for the whole ground to fit the narrower side of the window.
      const radius = Math.hypot(width, depth) / 2;
      const distance =
        ((radius * 0.68) / Math.sin((FIELD_OF_VIEW / 2) * (Math.PI / 180)) / narrow) *
        (isTall ? TALL_DISTANCE : 1);
      const [x, y, z] = (isTall ? TALL_VIEW_DIRECTION : VIEW_DIRECTION).map(
        (axis) => axis * distance,
      ) as [number, number, number];
      void camera.setLookAt(x, y, z, 0, isTall ? 0 : distance * HORIZON_LIFT, 0, animate);
    }
  }, [destination, world, width, depth, getSize]);

  return (
    <CameraControls
      ref={controls}
      makeDefault
      smoothTime={0.35}
      minDistance={6}
      maxDistance={span * 4}
      maxPolarAngle={Math.PI / 2 - 0.05}
      dollyToCursor
    />
  );
}

export default function CityScene({ world }: { world: World }) {
  const select = useView((view) => view.select);
  const labels = useRef<HTMLDivElement>(null);
  const { width, depth } = world.city;
  const span = Math.max(width, depth);

  return (
    <>
      <Canvas
        frameloop="demand"
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ fov: FIELD_OF_VIEW, near: 1, far: span * 16 }}
        onCreated={({ gl }) => {
          // Nothing moves after the city has risen, so shadows are drawn only until then.
          gl.shadowMap.autoUpdate = false;
          gl.shadowMap.needsUpdate = true;
        }}
        onPointerMissed={() => {
          select(undefined);
        }}
      >
        <Landscape span={span} />
        <hemisphereLight args={['#9c94e0', '#1a1430', 2.4]} />
        <directionalLight
          position={[-span * 0.6, span * 0.5, span * 0.25]}
          intensity={1.9}
          color="#ff9d7a"
          castShadow
          shadow-mapSize={[4096, 4096]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.25}
        >
          <orthographicCamera
            attach="shadow-camera"
            args={[-span * 0.75, span * 0.75, span * 0.75, -span * 0.75, 1, span * 2]}
          />
        </directionalLight>
        <Districts city={world.city} />
        <Streets streets={world.city.streets} />
        <Trees world={world} />
        <Traffic world={world} />
        <Buildings world={world} />
        <DependencyLines world={world} />
        <SelectionBeacon world={world} />
        <LabelProjector world={world} layerRef={labels} />
        <Camera world={world} />
      </Canvas>
      <LabelLayer world={world} ref={labels} />
    </>
  );
}
