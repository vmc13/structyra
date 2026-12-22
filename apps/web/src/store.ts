import type { RepositoryPath } from '@structyra/core';
import { create } from 'zustand';
import type { LensId } from './lenses.js';

interface ViewState {
  readonly selected: RepositoryPath | undefined;
  readonly hovered: RepositoryPath | undefined;
  readonly lens: LensId;
  /** What the camera should travel to. A new object means a new request. */
  readonly destination: { readonly path: RepositoryPath | undefined } | undefined;
  readonly select: (path: RepositoryPath | undefined) => void;
  readonly hover: (path: RepositoryPath | undefined) => void;
  readonly setLens: (lens: LensId) => void;
  /** Selects a file and moves the camera to it. */
  readonly visit: (path: RepositoryPath) => void;
  readonly showWholeCity: () => void;
}

export const useView = create<ViewState>()((set) => ({
  selected: undefined,
  hovered: undefined,
  lens: 'language',
  destination: undefined,
  select: (selected) => {
    set({ selected });
  },
  hover: (hovered) => {
    set({ hovered });
  },
  setLens: (lens) => {
    set({ lens });
  },
  visit: (path) => {
    set({ selected: path, destination: { path } });
  },
  showWholeCity: () => {
    set({ selected: undefined, destination: { path: undefined } });
  },
}));
