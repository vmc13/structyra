import type { Street } from '@structyra/city-engine';
import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  Matrix4,
  MeshLambertMaterial,
  type InstancedMesh,
} from 'three';
import { DRAW_ORDER } from './draw-order.js';

const VERTEX_DECLARATIONS = /* glsl */ `
attribute vec3 road; // half width and half depth of the block, width of the street
varying vec3 vRoad;
varying vec2 vFromBlock;
varying vec2 vWorld;
`;

// `position` holds the corner in x and z, and in y whether it is on the outside of the ring.
const vertex = (hasMarkings: boolean): string => /* glsl */ `
vRoad = road;
vFromBlock = position.xz * (road.xy + position.y * road.z * ${hasMarkings ? '0.5' : '1.0'});
vec3 transformed = vec3(vFromBlock.x, 0.0, vFromBlock.y);
vWorld = vFromBlock + instanceMatrix[3].xz;
`;

const FRAGMENT_DECLARATIONS = /* glsl */ `
varying vec3 vRoad;
varying vec2 vFromBlock;
varying vec2 vWorld;
`;

/**
 * Colours the ground by its distance to the block: pavement, asphalt, then half of the centre line.
 * The base layer covers the full street and the marked layer only the half next to its block, so
 * neighbouring blocks never paint over each other.
 */
const fragment = (hasMarkings: boolean): string => /* glsl */ `
#include <color_fragment>
vec3 lampLight = vec3(0.0);
vec2 beyond = abs(vFromBlock) - vRoad.xy;
float away = length(max(beyond, 0.0));
float street = vRoad.z;
if (away > street * ${hasMarkings ? '0.5' : '1.0'}) discard;
vec3 asphalt = vec3(0.022, 0.025, 0.045);
float detail = 1.0 - smoothstep(0.05, 0.3, fwidth(away));
asphalt *= 1.0 + detail * (fract(sin(dot(floor(vWorld * 14.0), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.5;
${
  hasMarkings
    ? /* glsl */ `
float blur = max(fwidth(away), 1e-4);
float pavement = 1.0 - smoothstep(street * 0.16 - blur, street * 0.16 + blur, away);
float isSide = beyond.x > 0.0 && beyond.y > 0.0 ? 0.0 : 1.0;
float along = beyond.x > 0.0 ? vWorld.y : vWorld.x;
// Paving stones, and a street lamp every few steps with its light on the ground.
vec2 stone = abs(fract(vWorld * 3.0) - 0.5);
float gap = smoothstep(0.42, 0.5, max(stone.x, stone.y)) * detail;
float spacing = 3.2;
vec2 fromLamp = vec2((fract(along / spacing) - 0.5) * spacing, away - street * 0.16);
// From afar the lamps merge into an even light.
float isNear = 1.0 - smoothstep(0.12, 0.5, fwidth(along));
float pool = exp(-fromLamp.x * fromLamp.x * 1.6);
float lamp = isSide * mix(0.42, pool, isNear) * exp(-fromLamp.y * fromLamp.y * 2.2 / max(street * 0.5, 0.45));
float dash = step(0.5, fract(along / 2.4));
float line = smoothstep(street * 0.5 - 0.07 - blur, street * 0.5 - 0.07 + blur, away);
// Narrow streets have no centre line. Lines thinner than a pixel fade out.
line *= dash * isSide * step(1.4, street) * (1.0 - smoothstep(0.1, 0.35, blur));
diffuseColor.rgb = mix(mix(asphalt, vec3(0.13, 0.14, 0.22) * (1.0 - 0.45 * gap), pavement), vec3(0.45, 0.42, 0.5), line);
lampLight = lamp * vec3(1.0, 0.45, 0.16) * mix(0.12, 0.26, pavement);
`
    : 'diffuseColor.rgb = asphalt;'
}
`;

/** A flat ring around a block. Drawing only the ring keeps nested streets from piling up. */
function createRingGeometry(): BufferGeometry {
  const corners = [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ] as const;
  const points = [0, 1].flatMap((outside) => corners.flatMap(([x, z]) => [x, outside, z]));
  const faces = corners.flatMap((_, inner) => {
    const next = (inner + 1) % 4;
    return [inner, inner + 4, next + 4, inner, next + 4, next];
  });
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(points, 3))
    .setAttribute('normal', new Float32BufferAttribute(Array(8).fill([0, 1, 0]).flat(), 3))
    .setIndex(faces);
}

function createRoadMaterial(hasMarkings: boolean): MeshLambertMaterial {
  const layer = hasMarkings ? 2 : 1;
  const material = new MeshLambertMaterial({
    // Drawn just above the plate, at any distance.
    polygonOffset: true,
    polygonOffsetFactor: -layer,
    polygonOffsetUnits: -4 * layer,
  });
  material.customProgramCacheKey = () => `road-${String(layer)}`;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_DECLARATIONS}`)
      .replace('#include <begin_vertex>', vertex(hasMarkings));
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_DECLARATIONS}`)
      .replace('#include <color_fragment>', fragment(hasMarkings))
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lampLight;',
      );
  };
  return material;
}

function RoadLayer({ streets, hasMarkings }: { streets: readonly Street[]; hasMarkings: boolean }) {
  const mesh = useRef<InstancedMesh>(null);
  const material = useMemo(() => createRoadMaterial(hasMarkings), [hasMarkings]);
  const geometry = useMemo(() => {
    const road = streets.flatMap(({ block, width }) => [block.width / 2, block.depth / 2, width]);
    return createRingGeometry().setAttribute(
      'road',
      new InstancedBufferAttribute(new Float32Array(road), 3),
    );
  }, [streets]);

  useLayoutEffect(() => {
    const current = mesh.current;
    if (current === null) return;
    const matrix = new Matrix4();
    streets.forEach(({ block, elevation }, index) => {
      matrix.setPosition(block.x, elevation + (hasMarkings ? 0.02 : 0.01), block.z);
      current.setMatrixAt(index, matrix);
    });
    current.instanceMatrix.needsUpdate = true;
  }, [streets, hasMarkings]);

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, material, streets.length]}
      receiveShadow
      frustumCulled={false}
      renderOrder={hasMarkings ? DRAW_ORDER.roadMarkings : DRAW_ORDER.roads}
    />
  );
}

/** Roads between directories, with pavements along the blocks. */
export function Streets({ streets }: { streets: readonly Street[] }) {
  return (
    <>
      <RoadLayer streets={streets} hasMarkings={false} />
      <RoadLayer streets={streets} hasMarkings />
    </>
  );
}
