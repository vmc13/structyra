import type { RepositoryPath, Snapshot } from '@structyra/core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { messages } from '../messages.js';
import { useView } from '../store.js';
import { createWorld } from '../world.js';
import { limitView, neighbour, placeAt, viewOf, zoomView } from './camera.js';
import { CityMap } from './city-map.js';

const at = (path: string): RepositoryPath => path as RepositoryPath;
const paths = Array.from(
  { length: 30 },
  (_, index) => `d${String(index % 4)}/f${String(index)}.ts`,
);
const world = createWorld({
  files: paths.map((path) => ({
    path,
    language: 'TypeScript',
    codeLines: 70,
    syntax: { complexity: 1, symbols: [], hasErrors: false },
  })),
  otherFiles: ['README.md'],
  dependencies: [
    { from: 'd0/f0.ts', status: 'verified', targets: ['d1/f1.ts'], kind: 'import', line: 1 },
    { from: 'd0/f0.ts', status: 'inferred', targets: ['d2/f2.ts'], kind: 'import', line: 2 },
  ],
} as unknown as Snapshot);

const SIZE = 600;
beforeEach(() => {
  useView.setState({ ...useView.getInitialState(), mode: 'map' }, true);
  // jsdom has no layout and no pointer capture.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, SIZE, SIZE),
  );
  Element.prototype.setPointerCapture = () => undefined;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const viewBox = (container: HTMLElement): number[] =>
  (container.querySelector('svg')?.getAttribute('viewBox') ?? '').split(' ').map(Number);

/** Where a file is in the window. */
function pixel(container: HTMLElement, path: string): { clientX: number; clientY: number } {
  const [left = 0, top = 0, span = 1] = viewBox(container);
  const { x, z } = world.places.get(at(path)) ?? { x: 0, z: 0 };
  return { clientX: ((x - left) / span) * SIZE, clientY: ((z - top) / span) * SIZE };
}

it('selects the file under the pointer, but not after dragging', () => {
  const { container } = render(<CityMap world={world} />);
  const map = screen.getByRole('application');
  fireEvent.click(map, pixel(container, 'd3/f7.ts'));
  expect(useView.getState().selected).toBe('d3/f7.ts');

  const [left = 0] = viewBox(container);
  const start = pixel(container, 'd0/f0.ts');
  const end = { ...start, clientX: start.clientX + 50 };
  fireEvent.pointerDown(map, { ...start, button: 0, pointerId: 1 });
  fireEvent.pointerMove(map, { ...end, pointerId: 1 });
  fireEvent.click(map, end);
  expect(useView.getState().selected).toBe('d3/f7.ts');
  expect(viewBox(container)[0]).toBeLessThan(left);
});

it('reaches every file with the arrow keys', () => {
  const steps = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;
  const seen = new Set<string>();
  const queue = [placeAt(world, 0, 0, Infinity)];
  for (const place of queue) {
    if (place === undefined || seen.has(place.path)) continue;
    seen.add(place.path);
    queue.push(...steps.map((step) => neighbour(world, place, step)));
  }
  expect(seen.size).toBe(world.places.size);
});

it('says which file the arrow keys reached and what its colour means', () => {
  useView.setState({ lens: 'lines' });
  render(<CityMap world={world} />);
  fireEvent.keyDown(screen.getByRole('application'), { key: 'ArrowRight' });
  const { selected } = useView.getState();
  expect(selected).toBeDefined();
  if (selected?.endsWith('.ts')) {
    expect(screen.getByRole('status').textContent).toContain('Lines of code: 61 to 150');
  }
  act(() => {
    useView.getState().select(at('README.md'));
  });
  expect(screen.getByRole('status').textContent).toBe(
    messages.selectedOnMap('README.md', '', messages.notCode),
  );
});

it('draws certain and uncertain dependencies differently', () => {
  useView.setState({ selected: at('d0/f0.ts') });
  const { container } = render(<CityMap world={world} />);
  const lines = [...container.querySelectorAll('path[fill=none]:last-child')];
  expect(lines.map((line) => line.hasAttribute('stroke-dasharray'))).toEqual([false, true]);
});

it('zooms around a point and stays inside the city', () => {
  const whole = viewOf(world, undefined);
  const zoomed = zoomView(whole, 0.5, 5, 3, world);
  expect(zoomed.span).toBeCloseTo(whole.span / 2);
  expect((5 - zoomed.x) / zoomed.span).toBeCloseTo((5 - whole.x) / whole.span);
  expect(zoomView(whole, 1e-9, 0, 0, world).span).toBe(12);
  expect(limitView({ x: 1e9, z: 0, span: 50 }, world).x).toBe(world.city.width / 2);
});
