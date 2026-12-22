export interface Size {
  readonly width: number;
  readonly depth: number;
}

export interface Packing<T> extends Size {
  /** Items with the position of their corner nearest to the origin. */
  readonly placed: readonly { readonly item: T; readonly x: number; readonly z: number }[];
}

interface Step {
  readonly x: number;
  readonly width: number;
  readonly z: number;
}

const EPSILON = 1e-9;
/** Width divided by depth that packings aim for. Screens are wider than they are tall. */
const ASPECT = 1.3;
const STEP_RATIO = 1.5;

/**
 * Rounds a width up to a coarse step. If the limit followed the area exactly, every new file would
 * move it slightly and could reflow the whole packing.
 */
function steppedWidth(width: number): number {
  let step = 4;
  while (step < width) step *= STEP_RATIO;
  return step;
}

/** Lowest front edge at which an item of this width fits when its left side is at `skyline[from]`. */
function restingDepth(skyline: readonly Step[], from: number, width: number): number {
  let z = 0;
  let remaining = width;
  for (let index = from; remaining > EPSILON; index += 1) {
    const step = skyline[index];
    if (step === undefined) break;
    z = Math.max(z, step.z);
    remaining -= step.width;
  }
  return z;
}

function raise(skyline: readonly Step[], x: number, width: number, z: number): Step[] {
  const end = x + width;
  const pieces: Step[] = [{ x, width, z }];
  for (const step of skyline) {
    const stepEnd = step.x + step.width;
    if (step.x < x - EPSILON) {
      pieces.push({ ...step, width: Math.min(stepEnd, x) - step.x });
    }
    if (stepEnd > end + EPSILON) {
      const start = Math.max(step.x, end);
      pieces.push({ x: start, width: stepEnd - start, z: step.z });
    }
  }
  return pieces.sort((a, b) => a.x - b.x);
}

/**
 * Packs rectangles in the given order, each one as near to the back as it fits. Keeping the order,
 * instead of sorting by size, is what keeps places recognisable when one rectangle grows. A few
 * fixed widths are tried and the most compact result wins.
 */
export function pack<T extends Size>(items: readonly T[], gap: number): Packing<T> {
  const area = items.reduce((sum, item) => sum + (item.width + gap) * (item.depth + gap), 0);
  const widest = Math.max(0, ...items.map(({ width }) => width));
  const estimate = steppedWidth(Math.sqrt(area * ASPECT));
  return [estimate / STEP_RATIO, estimate, estimate * STEP_RATIO]
    .map((width) => packInto(items, gap, Math.max(width, widest) + gap))
    .reduce((best, next) => (extent(next) < extent(best) - EPSILON ? next : best));
}

/** Half the perimeter, weighted by the wanted shape. Small means compact and well proportioned. */
function extent({ width, depth }: Size): number {
  return width / ASPECT + depth;
}

function packInto<T extends Size>(items: readonly T[], gap: number, limit: number): Packing<T> {
  let skyline: Step[] = [{ x: 0, width: limit, z: 0 }];
  const placed: { item: T; x: number; z: number }[] = [];
  for (const item of items) {
    const width = item.width + gap;
    const spots = skyline
      .map(({ x }, index) => ({ x, z: restingDepth(skyline, index, width) }))
      .filter(({ x }) => x + width <= limit + EPSILON);
    const spot = spots.reduce((best, next) => (next.z < best.z - EPSILON ? next : best));
    placed.push({ item, ...spot });
    skyline = raise(skyline, spot.x, width, spot.z + item.depth + gap);
  }
  return {
    placed,
    width: Math.max(0, ...placed.map(({ item, x }) => x + item.width)),
    depth: Math.max(0, ...placed.map(({ item, z }) => z + item.depth)),
  };
}
