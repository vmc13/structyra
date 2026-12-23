import {
  compareCodeUnits,
  type Dependency,
  type FileAnalysis,
  type RepositoryPath,
} from '@structyra/core';
import type { DependencyCycles } from '@structyra/graph-engine';
import { createGraph, reach, type Graph } from './links.js';

/** Changes when the same snapshot could give other missions, so that saved games are not mixed up. */
export const GAME_VERSION = 2;
export const MAX_STARS = 3;
export const MAX_HINTS = 2;

/** Fewer files than this can be seen at a glance, so there is nothing to look for. */
const MIN_FILES = 5;
const MIN_USERS = 2;
/** Enough lines to make people look, and few enough to follow them. */
const MIN_BRIDGE_USES = 2;
const MAX_BRIDGE_USES = 12;
const BRIDGE_ORIGINS = 50;
const MIN_AFFECTED = 2;
const MAX_AFFECTED = 6;

export type Mission =
  | {
      /** The file with the most lines, the most used file, or files of one dependency cycle. */
      readonly kind: 'tallest' | 'landmark' | 'cycle';
      readonly answers: readonly RepositoryPath[];
      readonly needed: number;
    }
  | {
      /** Every file that depends on the origin, directly or through others. */
      readonly kind: 'impact';
      readonly origin: RepositoryPath;
      readonly answers: readonly RepositoryPath[];
      readonly needed: number;
    }
  | {
      /** The files that link the origin to a destination it does not use directly. */
      readonly kind: 'bridge';
      readonly origin: RepositoryPath;
      readonly destination: RepositoryPath;
      readonly answers: readonly RepositoryPath[];
      readonly needed: number;
    };

export interface Attempt {
  /** Right answers so far, in order. */
  readonly found: readonly RepositoryPath[];
  readonly isRight: boolean;
  readonly isSolved: boolean;
}

export interface DetectiveCase {
  readonly missions: readonly Mission[];
  answer(mission: Mission, found: readonly RepositoryPath[], pick: RepositoryPath): Attempt;
  /** A right answer that is still missing. */
  nextAnswer(mission: Mission, found: readonly RepositoryPath[]): RepositoryPath | undefined;
  /** The references that prove a solved mission. None when the proof is a number. */
  evidence(mission: Mission, found: readonly RepositoryPath[]): readonly Dependency[];
}

/** Help and wrong answers cost one star each, so trying every building earns nothing. */
export const starsFor = (hints: number, wrongAnswers: number): number =>
  Math.max(MAX_STARS - hints - wrongAnswers, 0);

type Files = readonly FileAnalysis[];

function findTallest(files: Files): Mission {
  const most = files.reduce((lines, file) => Math.max(lines, file.codeLines), 0);
  const answers = files.filter(({ codeLines }) => codeLines === most).map(({ path }) => path);
  return { kind: 'tallest', answers, needed: 1 };
}

function findLandmark(files: Files, located: Graph, possible: Graph): Mission | undefined {
  const usersIn = ({ usedBy }: Graph, path: RepositoryPath): number => usedBy.get(path)?.size ?? 0;
  const most = files.reduce((users, { path }) => Math.max(users, usersIn(located, path)), 0);
  const [answers, others] = [true, false].map((isTop) =>
    files.map(({ path }) => path).filter((path) => (usersIn(located, path) === most) === isTop),
  ) as [RepositoryPath[], RepositoryPath[]];
  // Every ambiguous reference could count for another file, and the answer has to hold anyway.
  const isCertain =
    others.every((path) => usersIn(possible, path) < most) &&
    answers.every((path) => usersIn(possible, path) === most);
  return most >= MIN_USERS && isCertain ? { kind: 'landmark', answers, needed: 1 } : undefined;
}

/** Prefers an answer that is not `known` from another mission. */
function findBridge(
  files: Files,
  located: Graph,
  possible: Graph,
  known: readonly RepositoryPath[],
): Mission | undefined {
  const lines = new Map(files.map(({ path, codeLines }) => [path, codeLines]));
  const linesOf = (path: RepositoryPath): number => lines.get(path) ?? 0;
  const usesOf = ({ uses }: Graph, path: RepositoryPath) => [...(uses.get(path)?.keys() ?? [])];
  /** What the file depends on through exactly one other file, with every file in between. */
  const beyond = (graph: Graph, origin: RepositoryPath) => {
    const between = new Map<RepositoryPath, RepositoryPath[]>();
    for (const middle of usesOf(graph, origin)) {
      for (const destination of usesOf(graph, middle)) {
        const others = between.get(destination);
        if (others === undefined) between.set(destination, [middle]);
        else others.push(middle);
      }
    }
    return between;
  };

  const [best] = [...located.uses]
    .filter(([, { size }]) => size >= MIN_BRIDGE_USES && size <= MAX_BRIDGE_USES)
    .sort(([a, x], [b, y]) => y.size - x.size || linesOf(b) - linesOf(a) || compareCodeUnits(a, b))
    .slice(0, BRIDGE_ORIGINS)
    .flatMap(([origin]) => {
      const everyBridge = beyond(possible, origin);
      return [...beyond(located, origin)]
        .filter(
          ([destination, answers]) =>
            destination !== origin &&
            // An ambiguous reference could link them directly, or through one more file.
            possible.uses.get(origin)?.has(destination) !== true &&
            everyBridge.get(destination)?.length === answers.length,
        )
        .map(([destination, answers]) => {
          const users = located.usedBy.get(destination)?.size ?? 0;
          return {
            origin,
            destination,
            answers: answers.sort(compareCodeUnits),
            isRepeated: answers.some((path) => known.includes(path)),
            // Following the lines back from the destination should take some looking, but not too much.
            users: users > MAX_BRIDGE_USES ? 0 : users,
          };
        });
    })
    .sort(
      (a, b) =>
        Number(a.isRepeated) - Number(b.isRepeated) ||
        a.answers.length - b.answers.length ||
        b.users - a.users ||
        linesOf(b.destination) - linesOf(a.destination) ||
        compareCodeUnits(a.origin, b.origin) ||
        compareCodeUnits(a.destination, b.destination),
    );
  if (best === undefined) return undefined;
  const { origin, destination, answers } = best;
  return { kind: 'bridge', origin, destination, answers, needed: 1 };
}

function findImpact(files: Files, located: Graph, possible: Graph): Mission | undefined {
  const limit = MAX_AFFECTED;
  const [best] = files
    .flatMap(({ path: origin, codeLines }) => {
      const affected = reach(located.usedBy, origin, limit);
      const { size } = affected;
      if (size < MIN_AFFECTED || size > limit) return [];
      // An ambiguous reference could add a file, and then the list would not be complete.
      if (reach(possible.usedBy, origin, limit).size !== size) return [];
      const isDeep = [...affected.values()].some(({ distance }) => distance > 1);
      return [{ origin, codeLines, isDeep, answers: [...affected.keys()].sort(compareCodeUnits) }];
    })
    .sort(
      (a, b) =>
        Number(b.isDeep) - Number(a.isDeep) ||
        b.answers.length - a.answers.length ||
        b.codeLines - a.codeLines ||
        compareCodeUnits(a.origin, b.origin),
    );
  if (best === undefined) return undefined;
  const { origin, answers } = best;
  return { kind: 'impact', origin, answers, needed: answers.length };
}

function findCycle({ groups }: DependencyCycles): Mission | undefined {
  return groups.length === 0 ? undefined : { kind: 'cycle', answers: groups.flat(), needed: 2 };
}

/** Questions about one repository whose answers follow from located dependencies only. */
export function createCase(
  files: Files,
  dependencies: readonly Dependency[],
  cycles: DependencyCycles,
): DetectiveCase {
  const located = createGraph(dependencies, false);
  const possible = createGraph(dependencies, true);
  const landmark = findLandmark(files, located, possible);
  const missions =
    files.length < MIN_FILES
      ? []
      : [
          findTallest(files),
          landmark,
          findBridge(files, located, possible, landmark?.answers ?? []),
          findImpact(files, located, possible),
          findCycle(cycles),
        ].filter((mission) => mission !== undefined);

  const isAnswer = (
    mission: Mission,
    found: readonly RepositoryPath[],
    pick: RepositoryPath,
  ): boolean => {
    if (!mission.answers.includes(pick)) return false;
    const [first] = found;
    return mission.kind !== 'cycle' || !first || cycles.groupOf(first) === cycles.groupOf(pick);
  };

  const answer: DetectiveCase['answer'] = (mission, found, pick) => {
    const isRight = isAnswer(mission, found, pick);
    const next = isRight && !found.includes(pick) ? [...found, pick] : found;
    return { found: next, isRight, isSolved: next.length >= mission.needed };
  };

  const nextAnswer: DetectiveCase['nextAnswer'] = (mission, found) =>
    mission.answers.find((path) => !found.includes(path) && isAnswer(mission, found, path));

  const evidence: DetectiveCase['evidence'] = (mission, found) => {
    const [first] = found;
    switch (mission.kind) {
      case 'tallest':
        return [];
      case 'landmark':
        return first === undefined ? [] : [...(located.usedBy.get(first)?.values() ?? [])];
      case 'cycle':
        return first === undefined ? [] : cycles.shortestThrough(first);
      case 'impact':
        return [...reach(located.usedBy, mission.origin).values()].map((step) => step.evidence);
      case 'bridge': {
        if (first === undefined) return [];
        const steps = [
          located.uses.get(mission.origin)?.get(first),
          located.uses.get(first)?.get(mission.destination),
        ];
        return steps.filter((step) => step !== undefined);
      }
    }
  };

  return { missions, answer, nextAnswer, evidence };
}
