import type { District } from '@structyra/city-engine';
import type { World } from './world.js';

const MAX_LABELS = 16;
const LABEL_GAP = 6;

/** The largest directories, largest first. */
export const labelledDistricts = (world: World): readonly District[] =>
  world.city.districts
    .filter(({ level }) => level > 0 && level <= 4)
    .sort((a, b) => b.fileCount - a.fileCount)
    .slice(0, MAX_LABELS);

export function showAt(element: HTMLElement, x: number, y: number): void {
  element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  element.style.visibility = 'visible';
}

export function hide(element: HTMLElement): void {
  element.style.visibility = 'hidden';
}

/** Centres each label on its spot. Earlier labels win when two would collide. */
export function placeLabels(
  labels: readonly {
    readonly element: HTMLElement;
    readonly spot: { readonly x: number; readonly y: number } | undefined;
  }[],
): void {
  const taken: { x: number; y: number; width: number; height: number }[] = [];
  for (const { element, spot } of labels) {
    const { offsetWidth: width, offsetHeight: height } = element;
    const box = spot && { x: spot.x - width / 2, y: spot.y - height / 2, width, height };
    const isFree =
      box !== undefined &&
      taken.every(
        (other) =>
          box.x > other.x + other.width + LABEL_GAP ||
          other.x > box.x + box.width + LABEL_GAP ||
          box.y > other.y + other.height + LABEL_GAP ||
          other.y > box.y + box.height + LABEL_GAP,
      );
    if (isFree) {
      taken.push(box);
      showAt(element, box.x, box.y);
    } else hide(element);
  }
}
