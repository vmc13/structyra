import type { RepositoryPath, Snapshot } from '@structyra/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { act } from 'react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createDimming, useGame } from '../game.js';
import { messages } from '../messages.js';
import { useView } from '../store.js';
import { createWorld } from '../world.js';
import { Detective } from './detective.js';

const at = (path: string): RepositoryPath => path as RepositoryPath;
const text = messages.game;
const world = createWorld({
  schemaVersion: 2,
  analyzerVersion: 'test',
  repository: { owner: 'octo', name: 'demo' },
  commitSha: 'a'.repeat(40),
  files: ['a.ts', 'b.ts', 'c.ts', 'd.ts', 'lib/big.ts'].map((path, index) => ({
    path,
    language: 'TypeScript',
    codeLines: 10 + index,
  })),
  otherFiles: [],
  dependencies: [],
  coverage: { unparsedFiles: 0, oversizedFiles: 0, computedImports: 0 },
} as unknown as Snapshot);

const click = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};
const choose = (path: string): void => {
  act(() => {
    useView.getState().select(at(path));
  });
};

beforeEach(() => {
  localStorage.clear();
  useView.setState(useView.getInitialState(), true);
  useGame.setState(useGame.getInitialState(), true);
});
afterEach(cleanup);

it('plays a mission from the wrong answer to the title, and remembers it', () => {
  const { unmount } = render(<Detective world={world} />);
  click(text.play);
  expect(screen.getByText(text.questions.tallest)).toBeDefined();
  expect(screen.getByRole<HTMLButtonElement>('button', { name: text.selectFirst }).disabled).toBe(
    true,
  );

  choose('a.ts');
  click(text.answerWith('a.ts'));
  expect(screen.getByText(text.shorter('a.ts', 10))).toBeDefined();
  click(text.askHint);
  expect(screen.getByText(text.hints.tallest)).toBeDefined();

  // Another visit continues the same game.
  unmount();
  useGame.setState(useGame.getInitialState(), true);
  render(<Detective world={world} />);
  choose('lib/big.ts');
  click(text.answerWith('big.ts'));
  expect(screen.getByText(text.solvedTallest('big.ts', 14))).toBeDefined();
  expect(screen.getByText(text.stars(1, 3))).toBeDefined();
  click(text.seeResult);
  expect(screen.getByText(text.guideOf('demo'))).toBeDefined();
});

it('gives no title when the answer was shown', () => {
  render(<Detective world={world} />);
  click(text.play);
  click(text.askHint);
  click(text.askHint);
  expect(screen.getByText(text.hintFolder('lib'))).toBeDefined();
  click(text.showAnswer);
  expect(screen.getByText(text.stars(0, 3))).toBeDefined();
  click(text.seeResult);
  expect(screen.getByText(text.caseClosed)).toBeDefined();
});

it('lifts the fog one folder at a time', () => {
  render(<Detective world={world} />);
  click(text.play);
  choose('lib/big.ts');
  expect(useGame.getState().game.explored).toEqual(['lib']);
  const isBehind = createDimming(undefined, ['lib']);
  expect([isBehind(at('lib/big.ts')), isBehind(at('a.ts'))]).toEqual([false, true]);
  // What the selection needs is always visible.
  expect(createDimming(new Set([at('a.ts')]), [])(at('a.ts'))).toBe(false);
});

it('ignores a saved game that cannot be read', () => {
  const { unmount } = render(<Detective world={world} />);
  click(text.play);
  unmount();
  localStorage.setItem(useGame.getState().key ?? '', '{');
  render(<Detective world={world} />);
  expect(screen.getByRole('button', { name: text.play })).toBeDefined();
});
