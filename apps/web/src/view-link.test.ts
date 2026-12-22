import type { RepositoryPath, Snapshot } from '@structyra/core';
import { beforeEach, expect, it } from 'vitest';
import { useView } from './store.js';
import { readLink, syncViewWithAddress, writeLink } from './view-link.js';
import { createWorld } from './world.js';

const at = (path: string): RepositoryPath => path as RepositoryPath;
const odd = at('src/a&b=c #1 é+%2F.ts');
const world = createWorld({
  files: [odd, 'b.ts'].map((path) => ({ path, language: 'TypeScript', codeLines: 1 })),
  otherFiles: ['docs/guide.md'],
  dependencies: [],
} as unknown as Snapshot);

beforeEach(() => {
  useView.setState({ ...useView.getInitialState(), mode: 'city' }, true);
  history.replaceState(null, '', '/a/1');
});

it('restores exactly what was written, even with unusual file names', () => {
  const view = {
    selected: odd,
    lens: 'cycles',
    source: { path: at('b.ts'), line: 30 },
    mode: 'map',
  } as const;
  expect(readLink(`#${writeLink(view)}`, world)).toEqual(view);
  expect(
    writeLink({ selected: at('docs/guide.md'), lens: 'language', source: undefined, mode: 'city' }),
  ).toBe('file=docs/guide.md');
});

it.each(['', '#', '#file=gone.ts&lens=toString&source=docs/guide.md&line=2', '#line=-1&%%%'])(
  'opens the plain city for %j',
  (hash) => {
    expect(readLink(hash, world)).toEqual({
      selected: undefined,
      lens: 'language',
      source: undefined,
    });
  },
);

it('opens the code at the top when the line makes no sense', () => {
  expect(readLink('#source=b.ts&line=1.5', world).source).toEqual({ path: 'b.ts' });
});

it('keeps the address and the view together', () => {
  history.replaceState(null, '', '/a/1#file=b.ts&lens=complexity');
  const stop = syncViewWithAddress(world);
  expect(useView.getState()).toMatchObject({
    selected: 'b.ts',
    lens: 'complexity',
    destination: { path: 'b.ts' },
  });
  useView.getState().openSource(at('b.ts'), 4);
  expect(location.hash).toBe('#file=b.ts&lens=complexity&source=b.ts&line=4');

  history.replaceState(null, '', '/a/1#file=docs/guide.md');
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  expect(useView.getState()).toMatchObject({ selected: 'docs/guide.md', lens: 'language' });

  useView.getState().showWholeCity();
  expect(location.pathname + location.hash).toBe('/a/1');
  stop();
  useView.getState().select(at('b.ts'));
  expect(location.hash).toBe('');
});

it('opens the map from a link, and keeps it when a link says nothing', () => {
  history.replaceState(null, '', '/a/1#view=map');
  const stop = syncViewWithAddress(world);
  expect(useView.getState().mode).toBe('map');
  history.replaceState(null, '', '/a/1#file=b.ts');
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  expect(useView.getState().mode).toBe('map');
  expect(location.hash).toBe('#file=b.ts&view=map');
  stop();
});
