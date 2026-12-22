import { Canvas } from '@react-three/fiber';
import { Landscape } from './landscape.js';

const SPAN = 100;

/** The empty valley, before a city stands in it. */
export default function Backdrop() {
  return (
    <Canvas
      aria-hidden
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ fov: 40, near: 1, far: SPAN * 16, position: [55, 30, 110] }}
      onCreated={({ camera }) => {
        camera.lookAt(0, 24, 0);
      }}
    >
      <Landscape span={SPAN} />
    </Canvas>
  );
}
