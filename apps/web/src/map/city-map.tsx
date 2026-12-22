import type { RepositoryPath } from '@structyra/core';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { hide, labelledDistricts, placeLabels, showAt } from '../district-labels.js';
import { LENSES } from '../lenses.js';
import { messages } from '../messages.js';
import { useView } from '../store.js';
import { splitPath, type World } from '../world.js';
import { limitView, neighbour, placeAt, viewOf, zoomView } from './camera.js';
import { Files, Ground, Highlights, Lines } from './layers.js';

const ZOOM_STEP = 1.5;
/** How far from a file, in pixels, a click still selects it. */
const REACH = 6;
/** Moving further than this, in pixels, is dragging and not a click. */
const DRAG_START = 4;

const DIRECTIONS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** The city from above, with the same places, colours and lines as in 3D. */
export function CityMap({ world }: { world: World }) {
  const surface = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragged = useRef(0);
  const { select, hover } = useView.getState();
  const hovered = useView((state) => state.hovered);
  const destination = useView((state) => state.destination);

  const placeOf = (path: RepositoryPath | undefined) =>
    path === undefined ? undefined : world.places.get(path);
  const [view, setView] = useState(() => viewOf(world, placeOf(destination?.path)));
  const [reached, setReached] = useState(destination);
  if (destination !== reached) {
    setReached(destination);
    setView(viewOf(world, placeOf(destination?.path)));
  }

  /** From a position in the window to the map, for the view that is on screen. */
  const locate = (clientX: number, clientY: number) => {
    const { left, top, width, height } = (
      surface.current as HTMLDivElement
    ).getBoundingClientRect();
    const unit = view.span / Math.min(width, height);
    return {
      x: view.x + (clientX - left - width / 2) * unit,
      z: view.z + (clientY - top - height / 2) * unit,
      unit,
    };
  };
  const zoom = (factor: number): void => {
    setView(zoomView(view, factor, view.x, view.z, world));
  };

  // React listens to the wheel passively, which would let the browser zoom the page as well.
  useEffect(() => {
    const element = surface.current;
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault();
      const lines = event.deltaMode === 0 ? event.deltaY : event.deltaY * 33;
      const change = Math.min(Math.max(lines * (event.ctrlKey ? 0.01 : 0.0015), -0.5), 0.5);
      const { x, z } = locate(event.clientX, event.clientY);
      setView(zoomView(view, Math.exp(change), x, z, world));
    };
    element?.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      element?.removeEventListener('wheel', onWheel);
    };
  });

  useLayoutEffect(() => {
    const place = (): void => {
      const box = surface.current?.getBoundingClientRect();
      const elements = [...(labels.current?.children ?? [])] as HTMLElement[];
      const tip = elements.pop();
      if (box === undefined || tip === undefined) return;
      const scale = Math.min(box.width, box.height) / view.span;
      const project = (x: number, z: number) => ({
        x: box.width / 2 + (x - view.x) * scale,
        y: box.height / 2 + (z - view.z) * scale,
      });
      const districts = labelledDistricts(world);
      placeLabels(
        elements.map((element, index) => {
          const plate = districts[index]?.plate;
          return { element, spot: plate && project(plate.x, plate.z + plate.depth / 2) };
        }),
      );
      const over = hovered && world.places.get(hovered);
      if (!over) {
        hide(tip);
        return;
      }
      const roof = project(over.x, over.z - over.size / 2);
      const x = Math.min(Math.max(roof.x - tip.offsetWidth / 2, 4), box.width - tip.offsetWidth);
      showAt(tip, x, Math.max(roof.y - tip.offsetHeight - 8, 4));
    };
    place();
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('resize', place);
    };
  }, [world, view, hovered]);

  // One pointer moves the map. Two also zoom it, by how far apart they are.
  const onDrag = (id: number, clientX: number, clientY: number): void => {
    const before = [...pointers.current.values()];
    const last = pointers.current.get(id);
    if (last === undefined) return;
    dragged.current += Math.hypot(clientX - last.x, clientY - last.y);
    pointers.current.set(id, { x: clientX, y: clientY });
    if (dragged.current <= DRAG_START) return;
    const after = [...pointers.current.values()];
    const summary = ([a, b]: typeof before) => ({
      x: ((a?.x ?? 0) + (b ?? a ?? { x: 0 }).x) / 2,
      y: ((a?.y ?? 0) + (b ?? a ?? { y: 0 }).y) / 2,
      spread: a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 1,
    });
    const from = summary(before);
    const to = summary(after);
    const box = (surface.current as HTMLDivElement).getBoundingClientRect();
    setView((current) => {
      const { left, top, width, height } = box;
      const unit = current.span / Math.min(width, height);
      const moved = {
        ...current,
        x: current.x - (to.x - from.x) * unit,
        z: current.z - (to.y - from.y) * unit,
      };
      const x = moved.x + (to.x - left - width / 2) * unit;
      const z = moved.z + (to.y - top - height / 2) * unit;
      return zoomView(moved, from.spread / Math.max(to.spread, 1), x, z, world);
    });
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const direction = DIRECTIONS[event.key];
    if (direction) {
      const from = placeOf(useView.getState().selected);
      const next = from
        ? neighbour(world, from, direction)
        : placeAt(world, view.x, view.z, Infinity);
      if (next) {
        select(next.path);
        setView(limitView({ ...view, x: next.x, z: next.z }, world));
      }
    } else if (event.key === '+' || event.key === '=') zoom(1 / ZOOM_STEP);
    else if (event.key === '-') zoom(ZOOM_STEP);
    else if (event.key === '0') setView(viewOf(world, undefined));
    else return;
    event.preventDefault();
  };

  const tip = hovered === undefined ? undefined : splitPath(hovered);
  const { x, z, span } = view;
  return (
    <div className="relative h-full overflow-hidden bg-ground">
      <div
        ref={surface}
        role="application"
        tabIndex={0}
        aria-label={messages.map}
        aria-describedby="map-keys"
        className="h-full cursor-grab touch-none select-none focus-visible:-outline-offset-2 active:cursor-grabbing"
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          if (pointers.current.size === 0) dragged.current = 0;
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (pointers.current.size > 0) {
            onDrag(event.pointerId, event.clientX, event.clientY);
            return;
          }
          const { unit, ...point } = locate(event.clientX, event.clientY);
          const path = placeAt(world, point.x, point.z, unit * REACH)?.path;
          if (path !== hovered) hover(path);
        }}
        onPointerLeave={() => {
          hover(undefined);
        }}
        onLostPointerCapture={(event) => {
          pointers.current.delete(event.pointerId);
        }}
        onClick={(event) => {
          if (dragged.current > DRAG_START) return;
          const { unit, ...point } = locate(event.clientX, event.clientY);
          select(placeAt(world, point.x, point.z, unit * REACH)?.path);
        }}
      >
        <svg
          aria-hidden
          className="pointer-events-none size-full"
          viewBox={[x - span / 2, z - span / 2, span, span].join(' ')}
        >
          <Ground world={world} />
          <Files world={world} />
          <Lines world={world} />
          <Highlights world={world} />
        </svg>
      </div>
      <div
        ref={labels}
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden *:absolute *:top-0 *:left-0 *:whitespace-nowrap"
      >
        {labelledDistricts(world).map(({ path }) => (
          <span key={path} className="invisible rounded-xs bg-ground/85 px-1.5 py-0.5 text-xs">
            {splitPath(path).name}
          </span>
        ))}
        <div className="invisible rounded-xs bg-text px-2 py-1 text-ground">
          <div className="font-semibold">{tip?.name}</div>
          <div className="text-xs">{tip?.directory}</div>
        </div>
      </div>
      <p id="map-keys" className="sr-only">
        {messages.mapKeys}
      </p>
      <Announcement world={world} />
      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 rounded-xs bg-surface/95 max-sm:right-4 max-sm:left-auto max-sm:translate-x-0">
        <button
          type="button"
          aria-label={messages.zoomOut}
          className="size-9 text-lg hover:bg-line"
          onClick={() => {
            zoom(ZOOM_STEP);
          }}
        >
          −
        </button>
        <button
          type="button"
          aria-label={messages.zoomIn}
          className="size-9 text-lg hover:bg-line"
          onClick={() => {
            zoom(1 / ZOOM_STEP);
          }}
        >
          +
        </button>
      </div>
    </div>
  );
}

/** Says what a sighted person learns from the colour of the selected file. */
function Announcement({ world }: { world: World }) {
  const selected = useView((state) => state.selected);
  const lens = useView((state) => state.lens);
  const file = selected && world.files.get(selected);
  const { legend, colorOf } = LENSES[lens];
  const value = file && legend.find(({ color }) => color === colorOf(file, world))?.label;
  return (
    <p role="status" className="sr-only">
      {selected &&
        messages.selectedOnMap(
          splitPath(selected).name,
          splitPath(selected).directory,
          value === undefined ? messages.notCode : `${messages.lenses[lens]}: ${value}`,
        )}
    </p>
  );
}
