import type { RepositoryPath } from '@structyra/core';
import { create } from 'zustand';
import type { LensId } from './lenses.js';

interface ViewState {
  readonly selected: RepositoryPath | undefined;
  readonly hovered: RepositoryPath | undefined;
  readonly lens: LensId;
  /** What the camera should travel to. A new object means a new request. */
  readonly destination: { readonly path: RepositoryPath | undefined } | undefined;
  /** The file being read, and the line to show. */
  readonly source: { readonly path: RepositoryPath; readonly line?: number } | undefined;
  readonly select: (path: RepositoryPath | undefined) => void;
  readonly hover: (path: RepositoryPath | undefined) => void;
  readonly setLens: (lens: LensId) => void;
  /** Selects a file and moves the camera to it. */
  readonly visit: (path: RepositoryPath) => void;
  readonly showWholeCity: () => void;
  readonly openSource: (path: RepositoryPath, line?: number) => void;
  readonly closeSource: () => void;
}

/** An open viewer follows the selection. */
const follow = (
  { source }: ViewState,
  path: RepositoryPath | undefined,
): Pick<ViewState, 'selected' | 'source'> => ({
  selected: path,
  source: source && path ? { path } : undefined,
});

export const useView = create<ViewState>()((set) => ({
  selected: undefined,
  hovered: undefined,
  lens: 'language',
  destination: undefined,
  source: undefined,
  select: (path) => {
    set((view) => follow(view, path));
  },
  hover: (hovered) => {
    set({ hovered });
  },
  setLens: (lens) => {
    set({ lens });
  },
  visit: (path) => {
    set((view) => ({ ...follow(view, path), destination: { path } }));
  },
  showWholeCity: () => {
    set({ selected: undefined, source: undefined, destination: { path: undefined } });
  },
  openSource: (path, line) => {
    set({ source: line === undefined ? { path } : { path, line } });
  },
  closeSource: () => {
    set({ source: undefined });
  },
}));
