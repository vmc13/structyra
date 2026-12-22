import type { World, Place } from '../world.js';

/** The part of the map on screen. `span` is the length that fits the shorter side of the window. */
export interface MapView {
  readonly x: number;
  readonly z: number;
  readonly span: number;
}

const MIN_SPAN = 12;
const clamp = (value: number, low: number, high: number): number =>
  Math.min(Math.max(value, low), high);

const wholeSpan = ({ city }: World): number => Math.max(city.width, city.depth, MIN_SPAN) * 1.2;

/** Never leaves the city, and never zooms beyond what helps. */
export function limitView({ x, z, span }: MapView, world: World): MapView {
  const { width, depth } = world.city;
  return {
    x: clamp(x, -width / 2, width / 2),
    z: clamp(z, -depth / 2, depth / 2),
    span: clamp(span, MIN_SPAN, wholeSpan(world) * 1.5),
  };
}

/** Around one place, or the whole city. */
export function viewOf(world: World, place: Place | undefined): MapView {
  const whole = wholeSpan(world);
  if (place === undefined) return { x: 0, z: 0, span: whole };
  return { x: place.x, z: place.z, span: Math.min(Math.max(place.size * 14, 60), whole) };
}

/** Keeps the point at (`x`, `z`) in the same place on the screen. */
export function zoomView(view: MapView, factor: number, x: number, z: number, world: World) {
  const { span } = limitView({ ...view, span: view.span * factor }, world);
  const change = span / view.span;
  return limitView({ x: x + (view.x - x) * change, z: z + (view.z - z) * change, span }, world);
}

// ponytail: scans every place, an index is worth it only beyond the limit of 100,000 files.
function closest(
  places: Iterable<Place>,
  distance: (place: Place) => number,
  limit = Infinity,
): Place | undefined {
  let best: Place | undefined;
  let shortest = limit;
  for (const place of places) {
    const length = distance(place);
    if (length < shortest) {
      best = place;
      shortest = length;
    }
  }
  return best;
}

/** The place under a point, or the closest one within `tolerance`. */
export const placeAt = (
  { places }: World,
  x: number,
  z: number,
  tolerance: number,
): Place | undefined =>
  closest(
    places.values(),
    (place) => Math.max(Math.abs(place.x - x), Math.abs(place.z - z)) - place.size / 2,
    tolerance,
  );

/** The next place in a direction, given as a unit step. */
export const neighbour = (
  { places }: World,
  from: { readonly x: number; readonly z: number },
  [stepX, stepZ]: readonly [number, number],
): Place | undefined =>
  closest(places.values(), (place) => {
    const x = place.x - from.x;
    const z = place.z - from.z;
    const ahead = x * stepX + z * stepZ;
    const aside = Math.abs(x * stepZ) + Math.abs(z * stepX);
    return ahead > 0.01 && aside <= ahead ? ahead + aside * 2 : Infinity;
  });
