import type { BuildingKind } from '@structyra/city-engine';
import { BufferGeometry, Float32BufferAttribute, MeshLambertMaterial } from 'three';

type Point = readonly [x: number, y: number, z: number];

/** Collects faces of a building that is one unit wide and one unit tall. */
class ShapeBuilder {
  readonly #positions: number[] = [];
  readonly #shades: number[] = [];
  readonly #facades: number[] = [];

  /** Corners run counter-clockwise from the bottom left. A wall gets windows and neon. */
  quad(a: Point, b: Point, c: Point, d: Point, isWall: boolean): this {
    const width = isWall ? Math.hypot(b[0] - a[0], b[2] - a[2]) : 0;
    const height = isWall ? d[1] - a[1] : 0;
    const corner = (point: Point, u: number, v: number): void => {
      this.#positions.push(...point);
      // Darker at the foot, so that buildings sit in the model instead of floating on it.
      const shade = 0.55 + 0.45 * point[1];
      this.#shades.push(shade, shade, shade);
      this.#facades.push(u, v, width, height);
    };
    corner(a, 0, 0);
    corner(b, 1, 0);
    corner(c, 1, 1);
    corner(a, 0, 0);
    corner(c, 1, 1);
    corner(d, 0, 1);
    return this;
  }

  box(width: number, from: number, to: number, x = 0, z = 0): this {
    const [w, e, n, s] = [x - width / 2, x + width / 2, z - width / 2, z + width / 2];
    return this.quad([w, from, s], [e, from, s], [e, to, s], [w, to, s], true)
      .quad([e, from, s], [e, from, n], [e, to, n], [e, to, s], true)
      .quad([e, from, n], [w, from, n], [w, to, n], [e, to, n], true)
      .quad([w, from, n], [w, from, s], [w, to, s], [w, to, n], true)
      .quad([w, to, s], [e, to, s], [e, to, n], [w, to, n], false);
  }

  /** A ridge running along the x axis. */
  gable(width: number, from: number, to: number): this {
    const h = width / 2;
    return this.quad([-h, from, h], [h, from, h], [h, to, 0], [-h, to, 0], false)
      .quad([h, from, -h], [-h, from, -h], [-h, to, 0], [h, to, 0], false)
      .quad([h, from, h], [h, from, -h], [h, to, 0], [h, to, 0], false)
      .quad([-h, from, -h], [-h, from, h], [-h, to, 0], [-h, to, 0], false);
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.#positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.#shades, 3));
    geometry.setAttribute('facade', new Float32BufferAttribute(this.#facades, 4));
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** Every shape ends exactly at one, so that height always means the same thing. */
export function createShape(kind: BuildingKind): BufferGeometry {
  const shape = new ShapeBuilder();
  switch (kind) {
    case 'house':
      return shape.box(0.9, 0, 0.62).gable(1, 0.62, 1).build();
    case 'block':
      return shape.box(1, 0, 0.92).box(0.36, 0.92, 1, 0.16, -0.16).build();
    case 'tower':
      return shape
        .box(1, 0, 0.7)
        .box(0.78, 0.7, 0.9)
        .box(0.5, 0.9, 0.97)
        .box(0.12, 0.97, 1)
        .build();
  }
}

const VERTEX_DECLARATIONS = /* glsl */ `
attribute vec4 facade;
attribute float light;
varying vec2 vCell;
varying vec4 vWall; // distance from the left and the foot, then width and height
varying vec3 vWindows; // seed, share of lit windows, 1 where the face has windows
varying vec2 vRoof;
`;

const VERTEX = /* glsl */ `
#include <begin_vertex>
vec2 wall = facade.zw * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
vec2 cells = max(floor(wall / vec2(0.5, 0.62)), 1.0);
vCell = facade.xy * cells;
vRoof = position.xz * length(instanceMatrix[0].xyz);
vWall = vec4(facade.xy * wall, wall);
float face = dot(normal, vec3(1.0, 0.0, 2.0));
vWindows = vec3(
  fract(dot(instanceMatrix[3].xz, vec2(0.137, 0.291)) + face * 0.23) * 91.0,
  light,
  step(0.35, wall.y) * step(0.3, wall.x)
);
`;

const FRAGMENT_DECLARATIONS = /* glsl */ `
varying vec2 vCell;
varying vec4 vWall;
varying vec3 vWindows;
varying vec2 vRoof;
float windowHash(vec2 cell) {
  vec3 p = fract(vec3(cell.xyx) * 0.1031 + floor(vWindows.x + 0.5) * 0.071);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
`;

// Up close each window is drawn. From afar, where a window is smaller than a pixel, the wall takes
// the average colour instead, which avoids flicker. Neon runs along the top and corners of each
// wall in the colour of the lens, and its halo stands in for a costly glow effect.
const FRAGMENT = /* glsl */ `
#include <color_fragment>
vec3 lens = diffuseColor.rgb;
float isWall = step(1e-4, vWall.w);
vec2 blur = max(fwidth(vCell), 1e-4);
vec2 inCell = abs(fract(vCell) - 0.5);
vec2 pane = 1.0 - smoothstep(vec2(0.27, 0.3) - blur, vec2(0.27, 0.3) + blur, inCell);
float detail = 1.0 - smoothstep(0.3, 0.8, max(blur.x, blur.y));
float chance = windowHash(floor(vCell));
float isLit = step(chance, vWindows.y);
float glass = mix(0.32, pane.x * pane.y, detail) * vWindows.z;
float glow = glass * mix(vWindows.y, isLit, detail);

// Concrete panels: a joint at every second floor, and stains that run down.
float joint = smoothstep(0.42, 0.5, abs(fract(vCell.y * 0.5) - 0.5)) * detail;
float grain = windowHash(floor(vWall.xy * 9.0));
float stain = windowHash(vec2(floor(vWall.x * 5.0), 7.0));
float surface = 0.86 + detail * (0.16 * grain - 0.2 * stain * (vWall.y / max(vWall.w, 0.1)) - 0.3 * joint);

float pixel = max(fwidth(vWall.x) + fwidth(vWall.y), 1e-4);
float toTop = vWall.w - vWall.y;
float toCorner = min(vWall.x, vWall.z - vWall.x);
float strip = max(
  1.0 - smoothstep(0.05, 0.05 + pixel, toTop),
  0.55 * (1.0 - smoothstep(0.025, 0.025 + pixel, toCorner)) * step(1.2, vWall.w)
);
float halo = 0.34 * exp(-toTop * 3.2) + 0.12 * exp(-toCorner * 5.0);
float neon = isWall * (strip * min(0.09 / pixel, 1.0) + halo);

// Roofs are covered with slabs, some of them darker.
vec2 slab = vRoof * 2.2;
vec2 toJoint = abs(fract(slab) - 0.5);
float roofDetail = 1.0 - smoothstep(0.15, 0.5, max(fwidth(slab.x), fwidth(slab.y)));
float seam = smoothstep(0.45, 0.49, max(toJoint.x, toJoint.y));
float roof = 1.0 - roofDetail * (0.4 * seam + 0.3 * windowHash(floor(slab)) + 0.08 * windowHash(floor(vRoof * 16.0)));

diffuseColor.rgb = mix(lens * 0.7 * roof, lens * 0.5 * surface, isWall);
diffuseColor.rgb *= 1.0 - mix(0.6 * glass, glass, vWindows.y > 0.0 ? glow / max(glass, 1e-4) : 0.0);
`;

// Lit windows are warm, with a few cold ones. The difference has no meaning.
const EMISSIVE = /* glsl */ `
#include <emissivemap_fragment>
vec3 lamp = mix(vec3(1.0, 0.55, 0.2), vec3(0.45, 0.8, 1.0), detail * step(0.78, fract(chance * 17.0)));
totalEmissiveRadiance += lamp * glow * mix(0.6, 0.95, detail);
totalEmissiveRadiance += lens * (neon * 1.5 + mix(0.2 * roof, 0.05, isWall));
`;

/** Dark walls with windows. The `light` attribute is the share of them that is lit. */
export function createFacadeMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_DECLARATIONS}`)
      .replace('#include <begin_vertex>', VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_DECLARATIONS}`)
      .replace('#include <color_fragment>', FRAGMENT)
      .replace('#include <emissivemap_fragment>', EMISSIVE);
  };
  return material;
}
