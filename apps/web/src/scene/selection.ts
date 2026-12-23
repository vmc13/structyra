import type { RepositoryPath } from '@structyra/core';
import type { ThreeEvent } from '@react-three/fiber';
import { Color } from 'three';
import { useView } from '../store.js';

export const DIMMED = new Color('#14172b');
export const HOVERED = new Color('#ffffff');
export const SELECTED = '#e8b04a';

/** Hovering and selecting for an instanced mesh whose instances follow the order of `items`. */
export function pointerHandlers(items: readonly { readonly path: RepositoryPath }[]) {
  const { select, hover } = useView.getState();
  const pathOf = ({ instanceId }: ThreeEvent<MouseEvent>): RepositoryPath | undefined =>
    instanceId === undefined ? undefined : items[instanceId]?.path;
  return {
    onPointerMove: (event: ThreeEvent<PointerEvent>): void => {
      event.stopPropagation();
      const path = pathOf(event);
      if (path !== useView.getState().hovered) hover(path);
    },
    onPointerOut: (): void => {
      hover(undefined);
    },
    onClick: (event: ThreeEvent<MouseEvent>): void => {
      event.stopPropagation();
      // Releasing the button after dragging the camera is not a click on a file.
      if (event.delta <= 4) select(pathOf(event));
    },
  };
}
