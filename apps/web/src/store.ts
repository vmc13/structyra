import type { RepositoryPath } from '@structyra/core';
import { create } from 'zustand';
import type { LensId } from './lenses.js';
import { prefersReducedMotion } from './motion.js';
import { HAS_WEB_GL } from './web-gl.js';

/** The same city in 3D, or as a flat map. */
export type Mode = 'city' | 'map';

const MODE_KEY = 'structyra.mode';
const MOTION_KEY = 'structyra.motion';

export interface ViewState {
  readonly selected: RepositoryPath | undefined;
  readonly hovered: RepositoryPath | undefined;
  readonly lens: LensId;
  readonly mode: Mode;
  /** Whether cars and people move. */
  readonly isMoving: boolean;
  /** What the camera should travel to. A new object means a new request. */
  readonly destination: { readonly path: RepositoryPath | undefined } | undefined;
  /** The file being read, and the line to show. */
  readonly source: { readonly path: RepositoryPath; readonly line?: number } | undefined;
  readonly select: (path: RepositoryPath | undefined) => void;
  readonly hover: (path: RepositoryPath | undefined) => void;
  readonly setLens: (lens: LensId) => void;
  /** Remembered for the next visit. */
  /** Remembered for the next visit. */
  readonly setMoving: (isMoving: boolean) => void;
  readonly setMode: (mode: Mode) => void;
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
  mode: HAS_WEB_GL && localStorage.getItem(MODE_KEY) !== 'map' ? 'city' : 'map',
  isMoving: (localStorage.getItem(MOTION_KEY) ?? (prefersReducedMotion() ? 'off' : 'on')) === 'on',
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
  setMoving: (isMoving) => {
    localStorage.setItem(MOTION_KEY, isMoving ? 'on' : 'off');
    set({ isMoving });
  },
  setMode: (mode) => {
    localStorage.setItem(MODE_KEY, mode);
    set(({ selected }) => ({ mode, hovered: undefined, destination: { path: selected } }));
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
