import type { RepositoryPath, Snapshot } from '@structyra/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { messages } from '../messages.js';
import { useView } from '../store.js';
import { createWorld } from '../world.js';
import { SourceViewer } from './source-viewer.js';

const at = (path: string): RepositoryPath => path as RepositoryPath;
const sha = 'a'.repeat(40);
const file = (path: string) => ({ path, language: 'TypeScript', codeLines: 2 });
const world = createWorld({
  repository: { owner: 'octo', name: 'demo' },
  commitSha: sha,
  files: [file('src/#1 app.ts'), file('b.ts')],
  otherFiles: ['README.md'],
  dependencies: [
    {
      from: 'src/#1 app.ts',
      specifier: '../b',
      status: 'inferred',
      targets: ['b.ts'],
      kind: 'import',
      typeOnly: false,
      line: 2,
      rule: 'test',
    },
  ],
} as unknown as Snapshot);

// jsdom has no layout, which the code view measures.
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;

beforeEach(() => {
  useView.setState(useView.getInitialState(), true);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('reads the analysed commit and marks the requested line and the dependencies', async () => {
  const fetch = vi.fn<(url: string) => Promise<Response>>(() =>
    Promise.resolve(new Response("// <img src=x>\nimport '../b';\n")),
  );
  vi.stubGlobal('fetch', fetch);
  useView.getState().openSource(at('src/#1 app.ts'), 2);
  render(<SourceViewer world={world} />);
  const code = await screen.findByRole('textbox', { name: messages.sourceOf('#1 app.ts') });
  expect(fetch.mock.calls[0]?.[0]).toBe(
    `https://raw.githubusercontent.com/octo/demo/${sha}/src/%231%20app.ts`,
  );
  // Source is text, never markup.
  expect(code.querySelector('img')).toBeNull();
  const [first, second] = code.querySelectorAll('.cm-line');
  expect(first?.classList.contains('dependency')).toBe(false);
  expect([...(second?.classList ?? [])]).toEqual(
    expect.arrayContaining(['dependency', 'uncertain', 'target']),
  );
  expect(second?.getAttribute('title')).toBe('../b: Inferred\nb.ts');
});

it('explains a missing file and tries again', async () => {
  const answers = [new Response('', { status: 404 }), new Response('const back = 1;')];
  vi.stubGlobal('fetch', () => Promise.resolve(answers.shift()));
  useView.getState().openSource(at('b.ts'));
  render(<SourceViewer world={world} />);
  expect(await screen.findByText(messages.sourceProblems.missing)).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: messages.tryAgain }));
  expect((await screen.findByRole('textbox')).textContent).toContain('const back');
});

it('follows the selection while it is open', () => {
  const { openSource, visit, select } = useView.getState();
  visit(at('b.ts'));
  expect(useView.getState().source).toBeUndefined();
  openSource(at('b.ts'), 1);
  visit(at('src/#1 app.ts'));
  expect(useView.getState().source).toEqual({ path: 'src/#1 app.ts' });
  select(undefined);
  expect(useView.getState().source).toBeUndefined();
});
