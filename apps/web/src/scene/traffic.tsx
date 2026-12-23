import { createTraffic, type Traffic as StreetTraffic } from '@structyra/city-engine';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { useView } from '../store.js';
import type { World } from '../world.js';

/** Enough for smooth traffic, and half the work of drawing at the full rate of the screen. */
const FRAME_MS = 1000 / 30;

/**
 * Everything moves on the graphics card. Each instance walks a rounded ring around its block, so
 * nothing is computed for each car or person on each frame.
 */
const VERTEX = /* glsl */ `
uniform float time;
attribute vec4 block;  // centre and half extents
attribute vec4 trip;   // distance from the block, start (0 to 1), speed, ground height
attribute float scale;
attribute vec3 tint;
varying vec3 vColor;
varying vec2 vPlace;

void main() {
  float r = trip.x;
  vec2 extents = block.zw;
  float lap = 4.0 * (extents.x + extents.y) + 6.2831853 * r;
  float s = mod(trip.y * lap + trip.z * time, lap);
  vec2 at = vec2(0.0);
  vec2 ahead = vec2(1.0, 0.0);
  float corner = 1.5707963 * r;
  for (int side = 0; side < 4; side++) {
    vec2 e = side % 2 == 0 ? extents : extents.yx;
    bool isLast = false;
    if (s < 2.0 * e.x) {
      at = vec2(s - e.x, -e.y - r);
      isLast = true;
    } else if (s < 2.0 * e.x + corner) {
      float turn = (s - 2.0 * e.x) / r;
      at = vec2(e.x, -e.y) + r * vec2(sin(turn), -cos(turn));
      ahead = vec2(cos(turn), sin(turn));
      isLast = true;
    }
    if (isLast) {
      for (int turns = 0; turns < side; turns++) {
        at = vec2(-at.y, at.x);
        ahead = vec2(-ahead.y, ahead.x);
      }
      break;
    }
    s -= 2.0 * e.x + corner;
  }
  ahead *= sign(trip.z);
  vec3 local = position * scale;
  vec2 ground = block.xy + at + ahead * local.x + vec2(-ahead.y, ahead.x) * local.z;
  vColor = color * mix(vec3(1.0), tint, uv.x);
  vPlace = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(ground.x, trip.w + 0.03 + local.y, ground.y, 1.0);
}
`;

const SOLID = /* glsl */ `
varying vec3 vColor;
void main() {
  gl_FragColor = vec4(vColor, 1.0);
  #include <colorspace_fragment>
}
`;

/** Light on the road: white ahead of the car and red behind it. */
const GLOW = /* glsl */ `
varying vec2 vPlace;
void main() {
  vec2 p = vPlace * 2.0 - 1.0;
  float ahead = smoothstep(-0.1, 0.25, p.x);
  float beam = exp(-5.0 * p.y * p.y) * (1.0 - smoothstep(0.5, 1.0, abs(p.x))) * smoothstep(0.05, 0.3, abs(p.x));
  vec3 light = mix(vec3(1.0, 0.04, 0.12) * 0.9, vec3(0.75, 0.85, 1.0) * 0.8, ahead);
  gl_FragColor = vec4(light * beam * (1.0 - smoothstep(0.8, 1.0, abs(p.y))), 1.0);
  #include <colorspace_fragment>
}
`;

/** Paints a part. `tinted` parts take the colour of their instance. */
function paint(geometry: BufferGeometry, color: string, tinted = false): BufferGeometry {
  const { r, g, b } = new Color(color);
  const normal = geometry.getAttribute('normal');
  const colors: number[] = [];
  const uvs: number[] = [];
  for (let index = 0; index < normal.count; index += 1) {
    // Fixed light from above, so that the shape reads without real lights.
    const shade = 0.55 + 0.35 * normal.getY(index) + 0.1 * Math.abs(normal.getX(index));
    colors.push(r * shade, g * shade, b * shade);
    uvs.push(tinted ? 1 : 0, 0);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  return geometry;
}

/** One unit wide and pointing along x. */
const createCar = (): BufferGeometry =>
  mergeGeometries([
    paint(new BoxGeometry(2.2, 0.42, 1).translate(0, 0.36, 0), '#ffffff', true),
    paint(new BoxGeometry(1.1, 0.36, 0.84).translate(-0.12, 0.74, 0), '#1b2740'),
    paint(new BoxGeometry(0.06, 0.16, 0.9).translate(1.11, 0.4, 0), '#ffffff'),
    paint(new BoxGeometry(0.06, 0.12, 0.94).translate(-1.11, 0.44, 0), '#ff2440'),
  ]);

/** One unit tall. */
const createPerson = (): BufferGeometry =>
  mergeGeometries([
    paint(new BoxGeometry(0.16, 0.42, 0.2).translate(0, 0.21, 0), '#1a2036'),
    paint(new BoxGeometry(0.22, 0.36, 0.36).translate(0, 0.6, 0), '#ffffff', true),
    paint(new BoxGeometry(0.2, 0.2, 0.2).translate(0, 0.9, 0), '#c79a7d'),
  ]);

const createGlow = (): BufferGeometry => {
  const geometry = new PlaneGeometry(9, 2.6).rotateX(-Math.PI / 2);
  const { count } = geometry.getAttribute('position');
  return geometry.setAttribute('color', new Float32BufferAttribute(Array(count * 3).fill(1), 3));
};

/** They carry no meaning, only the number of cars and people does. */
const CAR_COLORS = ['#7f8da8', '#3b4664', '#a8b4c9', '#5a4a78', '#2f6272'];
const CLOTHES = ['#d9698f', '#5fb8c9', '#c9a45f', '#8f7fd1', '#b9c3d6'];

interface Moving {
  readonly block: number[];
  readonly trip: number[];
  readonly scale: number[];
  readonly tint: number[];
}

function collect(
  traffic: readonly StreetTraffic[],
  kind: 'cars' | 'people',
  palette: readonly string[],
): Moving {
  const result: Moving = { block: [], trip: [], scale: [], tint: [] };
  const colors = palette.map((color) => new Color(color).toArray());
  for (const { street, ...counts } of traffic) {
    const { block, width, elevation } = street;
    for (let index = 0; index < counts[kind]; index += 1) {
      const isCar = kind === 'cars';
      // Fixed by the place, so that the same city always looks the same.
      const start = (index + ((block.x * 0.37 + block.z * 0.73) % 1)) / counts[kind];
      const direction = !isCar && index % 2 === 1 ? -1 : 1;
      result.block.push(block.x, block.z, block.width / 2, block.depth / 2);
      result.trip.push(
        // The middle of the lane, or two paths on the pavement.
        width * (isCar ? 0.33 : 0.05 + (index % 2) * 0.06),
        ((start % 1) + 1) % 1,
        direction * (isCar ? 0.9 + width * 0.35 : 0.22),
        elevation,
      );
      result.scale.push(isCar ? Math.min(width * 0.22, 0.5) : 0.42);
      const color =
        colors[Math.abs(Math.round(block.x * 7 + block.z * 13) + index) % colors.length];
      result.tint.push(...(color ?? [1, 1, 1]));
    }
  }
  return result;
}

function instanced(base: BufferGeometry, moving: Moving): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(base.getIndex());
  for (const name of ['position', 'color', 'uv']) {
    geometry.setAttribute(name, base.getAttribute(name));
  }
  const add = (name: string, values: number[], size: number): void => {
    geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(values), size));
  };
  add('block', moving.block, 4);
  add('trip', moving.trip, 4);
  add('scale', moving.scale, 1);
  add('tint', moving.tint, 3);
  geometry.instanceCount = moving.scale.length;
  return geometry;
}

const sharedTime = { value: 0 };
const createMaterials = () => {
  const common = { uniforms: { time: sharedTime }, vertexShader: VERTEX, vertexColors: true };
  return {
    solid: new ShaderMaterial({ ...common, fragmentShader: SOLID }),
    glow: new ShaderMaterial({
      ...common,
      fragmentShader: GLOW,
      transparent: true,
      depthWrite: false,
      // Above the road, which is itself drawn slightly closer than it is.
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -16,
      blending: AdditiveBlending,
    }),
  };
};

/** Cars are dependencies between folders, and people are functions and classes. */
export function Traffic({ world }: { world: World }) {
  const isMoving = useView((view) => view.isMoving);
  const invalidate = useThree((state) => state.invalidate);
  const last = useRef<number>(undefined);
  const materials = useMemo(() => createMaterials(), []);
  const { cars, glow, people } = useMemo(() => {
    const { files, dependencies } = world.snapshot;
    const traffic = createTraffic(world.city, files, dependencies);
    const driving = collect(traffic, 'cars', CAR_COLORS);
    return {
      cars: instanced(createCar(), driving),
      glow: instanced(createGlow(), driving),
      people: instanced(createPerson(), collect(traffic, 'people', CLOTHES)),
    };
  }, [world]);

  useEffect(() => {
    if (!isMoving) return;
    const timer = setInterval(() => {
      invalidate();
    }, FRAME_MS);
    return () => {
      clearInterval(timer);
      last.current = undefined;
    };
  }, [isMoving, invalidate]);

  useFrame(() => {
    if (!isMoving) return;
    const now = performance.now();
    // After a pause, such as a hidden window, traffic continues from where it was.
    sharedTime.value += Math.min(now - (last.current ?? now), 100) / 1000;
    last.current = now;
  });

  return (
    <>
      <mesh geometry={cars} material={materials.solid} frustumCulled={false} />
      <mesh geometry={people} material={materials.solid} frustumCulled={false} />
      <mesh geometry={glow} material={materials.glow} frustumCulled={false} />
    </>
  );
}
