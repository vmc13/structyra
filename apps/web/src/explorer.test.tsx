import type { FileAnalysis, RepositoryPath, Snapshot } from '@structyra/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LENSES } from './lenses.js';
import { loadSnapshot } from './load-snapshot.js';
import { messages } from './messages.js';
import { useView } from './store.js';
import { CycleList } from './ui/cycle-list.js';
import { Inspector } from './ui/inspector.js';
import { Legend } from './ui/legend.js';
import { LensPanel } from './ui/lens-panel.js';
import { Search } from './ui/search.js';
import { createWorld, relatedFiles } from './world.js';

const at = (path: string): RepositoryPath => path as RepositoryPath;

const file = (path: string, complexity: number): FileAnalysis => ({
  path: at(path),
  language: 'TypeScript',
  codeLines: 10,
  syntax: { complexity, symbols: [], hasErrors: false },
});

const snapshot: Snapshot = {
  schemaVersion: 2,
  repository: { owner: 'octo', name: 'demo' },
  commitSha: 'a'.repeat(40),
  files: [
    file('src/app.ts', 200),
    file('src/app/util.ts', 1),
    { path: 'main.go', language: 'Go', codeLines: 5 },
  ],
  otherFiles: [at('docs/guide.md')],
  dependencies: [
    {
      from: 'src/app.ts',
      specifier: './app/util',
      status: 'inferred',
      targets: ['src/app/util.ts'],
      kind: 'import',
      typeOnly: false,
      line: 3,
      rule: 'relative',
    },
  ],
  coverage: { unparsedFiles: 1, oversizedFiles: 0, computedImports: 0 },
} as unknown as Snapshot;
const world = createWorld(snapshot);

beforeEach(() => {
  useView.setState(useView.getInitialState(), true);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('finds a file with the keyboard, preferring matches in the file name', () => {
  render(<Search files={[...world.places.keys()]} />);
  const input = screen.getByRole('combobox');
  fireEvent.change(input, { target: { value: 'APP' } });
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
    'app.tssrc',
    'util.tssrc/app',
  ]);
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(useView.getState().selected).toBe('src/app/util.ts');
});

it('puts names that start with the query first', () => {
  render(<Search files={[at('a/benchUtil.ts'), at('b/util.ts')]} />);
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'util.ts' } });
  expect(screen.getAllByRole('option')[0]?.textContent).toBe('util.tsb');
});

it('shows the status and the source line of each dependency', () => {
  useView.setState({ selected: at('src/app.ts') });
  render(<Inspector world={world} />);
  expect(screen.getByText(messages.status.inferred)).toBeDefined();
  fireEvent.click(screen.getByText('line 3'));
  expect(useView.getState().source).toEqual({ path: 'src/app.ts', line: 3 });
  fireEvent.click(screen.getByText('util.ts'));
  expect(useView.getState().selected).toBe('src/app/util.ts');
});

it('says when a language is not parsed instead of showing zeros', () => {
  useView.setState({ selected: at('main.go') });
  render(<Inspector world={world} />);
  expect(screen.getByText(messages.languageNotParsed('Go'))).toBeDefined();
  expect(screen.getAllByText('–')).toHaveLength(3);
});

it('explains files that are not code', () => {
  useView.setState({ selected: at('docs/guide.md') });
  render(<Inspector world={world} />);
  expect(screen.getByText(messages.notCode)).toBeDefined();
  expect(screen.queryByText(messages.linesOfCode)).toBeNull();
});

it('opens a cycle from the list and explains it', () => {
  const [forward] = snapshot.dependencies;
  if (forward === undefined) throw new Error('The fixture has a dependency');
  const back = { ...forward, from: at('src/app/util.ts'), targets: [at('src/app.ts')], line: 7 };
  const circular = createWorld({ ...snapshot, dependencies: [forward, back] });
  useView.setState({ lens: 'cycles' });
  render(
    <>
      <CycleList world={circular} />
      <Inspector world={circular} />
    </>,
  );
  fireEvent.click(screen.getByRole('button', { name: '2 files src/app.ts' }));
  expect(useView.getState().selected).toBe('src/app.ts');
  expect(screen.getByText(messages.cycleExplanation(2))).toBeDefined();
  expect(screen.getAllByText('line 7').length).toBeGreaterThan(0);
  expect(relatedFiles(circular, at('src/app.ts'), true)?.size).toBe(2);
});

it('remembers that the lens panel was collapsed', () => {
  localStorage.clear();
  const { container, unmount } = render(<LensPanel>text</LensPanel>);
  const panel = container.querySelector('details');
  expect(panel?.open).toBe(true);
  if (panel) panel.open = false;
  fireEvent(panel ?? container, new Event('toggle'));
  unmount();
  render(<LensPanel>text</LensPanel>);
  expect(document.querySelector('details')?.open).toBe(false);
});

it('explains only what is on the screen', () => {
  useView.setState({ mode: 'city' });
  const { rerender } = render(<Legend />);
  expect(screen.getByText('Building')).toBeDefined();
  expect(screen.getByText('Car')).toBeDefined();
  useView.setState({ mode: 'map' });
  rerender(<Legend />);
  expect(screen.getByText('Square')).toBeDefined();
  expect(screen.queryByText('Car')).toBeNull();
});

it('only paints colours that the legend explains', () => {
  for (const { legend, colorOf } of Object.values(LENSES)) {
    const explained = legend.map(({ color }) => color);
    for (const item of snapshot.files) expect(explained).toContain(colorOf(item, world));
  }
});

it('treats the page fallback of the development server as a missing snapshot', async () => {
  const page = new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } });
  vi.stubGlobal('fetch', () => Promise.resolve(page));
  expect(await loadSnapshot()).toEqual({ status: 'missing' });
});
