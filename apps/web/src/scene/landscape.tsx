import { useMemo } from 'react';
import { BackSide, Color, PlaneGeometry, ShaderMaterial } from 'three';
import { DRAW_ORDER } from './draw-order.js';

/** Distances are in city spans, so that every city gets the same view. */
const RADIUS = 9;
const SEGMENTS = 140;

const colors = {
  horizon: { value: new Color('#2c2244') },
  zenith: { value: new Color('#070817') },
  afterglow: { value: new Color('#e0583f') },
  dusk: { value: new Color('#66285f') },
  valley: { value: new Color('#10122a') },
  ridge: { value: new Color('#2b2147') },
  contour: { value: new Color('#7d4f9c') },
};

/** Low hills around a flat valley where the city stands. Fixed, never random. */
function hillHeight(x: number, z: number): number {
  const distance = Math.hypot(x, z);
  const rise = Math.min(Math.max((distance - 0.85) / 3.6, 0), 1);
  const waves =
    Math.sin(x * 1.7 + 0.6) * Math.cos(z * 1.3 - 0.4) +
    0.55 * Math.sin(x * 3.1 - z * 2.3 + 1.9) +
    0.3 * Math.cos(x * 5.3 + z * 4.7);
  return rise * rise * (3 - 2 * rise) * (0.17 + 0.12 * waves);
}

function createTerrain(): PlaneGeometry {
  const geometry = new PlaneGeometry(RADIUS * 2, RADIUS * 2, SEGMENTS, SEGMENTS).rotateX(
    -Math.PI / 2,
  );
  const position = geometry.getAttribute('position');
  for (let index = 0; index < position.count; index += 1) {
    position.setY(index, hillHeight(position.getX(index), position.getZ(index)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

const terrainMaterial = (): ShaderMaterial =>
  new ShaderMaterial({
    uniforms: colors,
    vertexShader: /* glsl */ `
      varying vec3 vPlace;
      varying vec3 vNormalUp;
      void main() {
        vPlace = position;
        vNormalUp = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 horizon, valley, ridge, contour;
      varying vec3 vPlace;
      varying vec3 vNormalUp;
      void main() {
        float light = 0.62 + 0.5 * dot(normalize(vNormalUp), normalize(vec3(-0.75, 0.55, 0.4)));
        vec3 color = mix(valley, ridge, smoothstep(0.0, 0.32, vPlace.y)) * light;
        // Contour lines, as on a survey map.
        float level = vPlace.y * 34.0;
        float width = max(fwidth(level), 1e-4);
        float line = 1.0 - smoothstep(0.6, 1.5, abs(fract(level - 0.5) - 0.5) / width);
        color = mix(color, contour, line * 0.4 * step(0.008, vPlace.y) * (1.0 - smoothstep(0.2, 0.6, width)));
        // The land fades into the sky before it ends.
        color = mix(color, horizon, smoothstep(2.2, 7.5, length(vPlace.xz)));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

const skyMaterial = (): ShaderMaterial =>
  new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: colors,
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 horizon, zenith, afterglow, dusk;
      varying vec3 vDirection;
      float hash(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.zyx + 31.32);
        return fract((p.x + p.y) * p.z);
      }
      void main() {
        vec3 direction = normalize(vDirection);
        float up = max(direction.y, 0.0);
        vec3 color = mix(horizon, zenith, 1.0 - pow(1.0 - min(up * 1.7, 1.0), 2.0));
        // The last daylight, ahead of the opening view.
        float west = max(dot(normalize(direction.xz + 1e-5), normalize(vec2(-0.75, -0.65))), 0.0);
        color = mix(color, dusk, (0.15 + 0.6 * west) * exp(-up * 6.0));
        color = mix(color, afterglow, pow(west, 3.0) * 0.75 * exp(-up * 15.0));
        // Thin clouds, lit from below.
        float cloud = sin(direction.x * 5.0 + direction.y * 46.0) * sin(direction.z * 4.0 - direction.y * 27.0);
        color += afterglow * smoothstep(0.35, 1.0, cloud) * west * 0.16 * exp(-up * 6.0) * smoothstep(0.0, 0.06, up);
        vec3 grid = direction * 130.0;
        float star = step(0.9965, hash(floor(grid))) * smoothstep(0.3, 0.05, length(fract(grid) - 0.5));
        color += star * 0.55 * smoothstep(0.12, 0.5, up);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

/** Scenery only: nothing here stands for code, so it stays outside the edge of the city. */
export function Landscape({ span }: { span: number }) {
  const terrain = useMemo(() => createTerrain(), []);
  const ground = useMemo(() => terrainMaterial(), []);
  const sky = useMemo(() => skyMaterial(), []);
  return (
    <group scale={span}>
      <mesh
        geometry={terrain}
        material={ground}
        renderOrder={DRAW_ORDER.terrain}
        position-y={-0.3 / span}
      />
      <mesh material={sky} renderOrder={DRAW_ORDER.sky}>
        <sphereGeometry args={[RADIUS * 1.05, 48, 24]} />
      </mesh>
    </group>
  );
}
