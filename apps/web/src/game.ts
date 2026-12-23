import type { RepositoryPath } from '@structyra/core';
import { GAME_VERSION, type Attempt } from '@structyra/game-engine';
import { create } from 'zustand';
import { splitPath, type World } from './world.js';

export interface MissionProgress {
  readonly found: readonly RepositoryPath[];
  /** Wrong answers, each counted once. */
  readonly tried: readonly RepositoryPath[];
  readonly hints: number;
  /** `shown` when the person asked for the answer. */
  readonly status: 'open' | 'solved' | 'shown';
}

export interface Game {
  readonly isPlaying: boolean;
  readonly current: number;
  readonly hasFog: boolean;
  /** Directories that the fog has left. */
  readonly explored: readonly string[];
  readonly missions: readonly MissionProgress[];
}

const NEW_MISSION: MissionProgress = { found: [], tried: [], hints: 0, status: 'open' };
const NEW_GAME: Game = {
  isPlaying: false,
  current: 0,
  hasFog: false,
  explored: [],
  missions: [],
};

/** Another commit or another version of the analysis can have other answers. */
const keyOf = ({ snapshot }: World): string => {
  const { repository, commitSha, analyzerVersion } = snapshot;
  return `structyra.game.${[GAME_VERSION, analyzerVersion, repository.owner, repository.name, commitSha].join('/')}`;
};

interface GameStore {
  readonly game: Game;
  readonly key: string | undefined;
  /** Continues the saved game of this city, if there is one. */
  readonly load: (world: World) => void;
  readonly start: (missionCount: number) => void;
  readonly change: (change: Partial<Game>) => void;
  readonly changeMission: (change: Partial<MissionProgress>) => void;
  readonly explore: (path: RepositoryPath) => void;
}

function readGame(key: string): Game {
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? NEW_GAME : { ...NEW_GAME, ...(JSON.parse(saved) as Partial<Game>) };
  } catch {
    return NEW_GAME;
  }
}

export const useGame = create<GameStore>()((set, get) => {
  const save = (game: Game): void => {
    const { key } = get();
    set({ game });
    if (key !== undefined) localStorage.setItem(key, JSON.stringify(game));
  };
  return {
    game: NEW_GAME,
    key: undefined,
    load: (world) => {
      const key = keyOf(world);
      set({ key, game: readGame(key) });
    },
    start: (missionCount) => {
      const { hasFog } = get().game;
      const missions = Array.from({ length: missionCount }, () => NEW_MISSION);
      save({ ...NEW_GAME, isPlaying: true, hasFog, missions });
    },
    change: (change) => {
      save({ ...get().game, ...change });
    },
    changeMission: (change) => {
      const { game } = get();
      const missions = game.missions.map((mission, index) =>
        index === game.current ? { ...mission, ...change } : mission,
      );
      save({ ...game, missions });
    },
    explore: (path) => {
      const { game } = get();
      const { directory } = splitPath(path);
      if (!game.isPlaying || game.explored.includes(directory)) return;
      save({ ...game, explored: [...game.explored, directory] });
    },
  };
});

/** What an attempt changes in the progress of its mission. */
export function applyAttempt(
  { tried }: MissionProgress,
  { found, isRight, isSolved }: Attempt,
  pick: RepositoryPath,
): Partial<MissionProgress> {
  if (!isRight) return { tried: [...new Set([...tried, pick])] };
  return { found, ...(isSolved ? { status: 'solved' } : {}) };
}

/** The directories without fog, or nothing when the whole city is clear. */
export const useExplored = (): readonly string[] | undefined =>
  useGame(({ game }) => (game.isPlaying && game.hasFog ? game.explored : undefined));

/**
 * Whether a file steps back: it has nothing to do with the selection or, without a selection, its
 * directory is still in the fog.
 */
export function createDimming(
  related: ReadonlySet<RepositoryPath> | undefined,
  explored: readonly string[] | undefined,
): (path: RepositoryPath) => boolean {
  if (related !== undefined) return (path) => !related.has(path);
  if (explored === undefined) return () => false;
  const clear = new Set(explored);
  return (path) => !clear.has(splitPath(path).directory);
}
