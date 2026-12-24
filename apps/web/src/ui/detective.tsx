import type { RepositoryPath } from '@structyra/core';
import {
  createCase,
  MAX_HINTS,
  MAX_STARS,
  starsFor,
  type DetectiveCase,
  type Mission,
} from '@structyra/game-engine';
import { useEffect, useMemo } from 'react';
import { applyAttempt, useGame, type MissionProgress } from '../game.js';
import { messages } from '../messages.js';
import { useView } from '../store.js';
import { shortName, splitPath, type World } from '../world.js';
import { FileLink } from './file-link.js';

const PRIMARY =
  'rounded-xs bg-signal px-3 py-1.5 font-semibold text-ground hover:brightness-110 disabled:bg-line disabled:text-muted disabled:hover:brightness-100';
const SECONDARY = 'text-flow hover:underline';
/** Enough references to understand an answer. The inspector lists all of them. */
const MAX_EVIDENCE = 4;

const text = messages.game;

const starsOf = ({ status, hints, tried }: MissionProgress): number =>
  status === 'solved' ? starsFor(hints, tried.length) : 0;

function Stars({ count, of }: { count: number; of: number }) {
  return (
    <span className="whitespace-nowrap">
      <span className="sr-only">{text.stars(count, of)}</span>
      <span aria-hidden className="text-signal">
        {'★'.repeat(count)}
        <span className="text-line">{'★'.repeat(of - count)}</span>
      </span>
    </span>
  );
}

function questionOf(mission: Mission, world: World): string {
  if (mission.kind === 'bridge') {
    return text.bridge(shortName(world, mission.origin), shortName(world, mission.destination));
  }
  if (mission.kind === 'impact')
    return text.impact(shortName(world, mission.origin), mission.needed);
  return text.questions[mission.kind];
}

function wrongReason(
  mission: Mission,
  { found }: MissionProgress,
  pick: RepositoryPath,
  world: World,
): string {
  const name = shortName(world, pick);
  switch (mission.kind) {
    case 'tallest':
      return text.shorter(name, world.files.get(pick)?.codeLines ?? 0);
    case 'landmark':
      return text.lessUsed(name, world.dependencies.fanIn(pick));
    case 'cycle':
      return found.length === 0 ? text.noCircle(name) : text.otherCircle(name);
    case 'impact':
      return text.unaffected(name, shortName(world, mission.origin));
    case 'bridge': {
      const isUsed = world.dependencies.incoming(pick).some(({ from }) => from === mission.origin);
      return isUsed
        ? text.doesNotUse(name, shortName(world, mission.destination))
        : text.doesNotUse(shortName(world, mission.origin), name);
    }
  }
}

function explanationOf(mission: Mission, found: readonly RepositoryPath[], world: World): string {
  const [first] = found;
  if (first === undefined) return '';
  switch (mission.kind) {
    case 'tallest':
      return text.solvedTallest(shortName(world, first), world.files.get(first)?.codeLines ?? 0);
    case 'landmark':
      return text.solvedLandmark(shortName(world, first), world.dependencies.fanIn(first));
    case 'cycle':
      return text.solvedCycle(world.cycles.groupOf(first)?.length ?? 0);
    case 'impact':
      return text.solvedImpact(shortName(world, mission.origin));
    case 'bridge':
      return text.solvedBridge(
        shortName(world, mission.origin),
        shortName(world, first),
        shortName(world, mission.destination),
      );
  }
}

/** The files found so far, and for some missions the files in the question. */
function Clues({ mission, found }: { mission: Mission; found: readonly RepositoryPath[] }) {
  const hasOrigin = mission.kind === 'impact' || mission.kind === 'bridge';
  return (
    <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1 empty:hidden max-sm:grid-cols-[auto_1fr_auto_1fr]">
      {hasOrigin && (
        <>
          <dt className="text-xs text-muted">{text.origin[mission.kind]}</dt>
          <dd className={`min-w-0 ${mission.kind === 'impact' ? 'max-sm:col-span-3' : ''}`}>
            <FileLink path={mission.origin} />
          </dd>
        </>
      )}
      {mission.kind === 'bridge' && (
        <>
          <dt className="text-xs text-muted">{text.destination}</dt>
          <dd className="min-w-0">
            <FileLink path={mission.destination} />
          </dd>
        </>
      )}
      {found.length > 0 && mission.needed > 1 && (
        <>
          <dt className="col-start-1 text-xs text-muted">
            {text.foundOf(found.length, mission.needed)}
          </dt>
          <dd className="col-start-2 -col-end-1 grid max-h-32 min-w-0 max-sm:max-h-16 gap-1 overflow-y-auto">
            {found.map((path) => (
              <FileLink key={path} path={path} />
            ))}
          </dd>
        </>
      )}
    </dl>
  );
}

function Evidence({
  world,
  detective,
  mission,
  found,
}: {
  world: World;
  detective: DetectiveCase;
  mission: Mission;
  found: readonly RepositoryPath[];
}) {
  const openSource = useView((view) => view.openSource);
  const evidence = detective.evidence(mission, found);
  if (evidence.length === 0) return null;
  return (
    <div>
      <p className="text-xs text-muted">{text.evidence(evidence.length, MAX_EVIDENCE)}</p>
      <ul>
        {evidence.slice(0, MAX_EVIDENCE).map(({ from, line, targets: [target], status }) => (
          <li key={`${from} ${String(line)}`}>
            <button
              type="button"
              className="w-full text-left text-xs hover:underline"
              onClick={() => {
                openSource(from, line);
              }}
            >
              {target && text.uses(shortName(world, from), shortName(world, target))}{' '}
              <span className="text-muted">
                {messages.atLine(line)}
                {status !== 'verified' && ` (${messages.status[status].toLowerCase()})`}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function OpenMission({
  world,
  detective,
  mission,
  progress,
}: {
  world: World;
  detective: DetectiveCase;
  mission: Mission;
  progress: MissionProgress;
}) {
  const { changeMission } = useGame.getState();
  const selected = useView((view) => view.selected);
  const pick = selected !== undefined && world.files.has(selected) ? selected : undefined;
  const { found, tried, hints } = progress;
  const isKnown = pick !== undefined && found.includes(pick);
  const isInQuestion =
    (mission.kind === 'impact' || mission.kind === 'bridge') &&
    (pick === mission.origin || (mission.kind === 'bridge' && pick === mission.destination));
  const isWrong = pick !== undefined && tried.includes(pick);
  const next = detective.nextAnswer(mission, found);

  const showAnswer = (): void => {
    let shown = found;
    // Never more steps than there are files, whatever a saved game says.
    for (let left = world.files.size; left > 0; left -= 1) {
      const path = detective.nextAnswer(mission, shown);
      if (path === undefined) break;
      const attempt = detective.answer(mission, shown, path);
      shown = attempt.found;
      if (attempt.isSolved) break;
    }
    changeMission({ found: shown, status: 'shown' });
  };

  return (
    <>
      <p className="text-base leading-snug max-sm:text-sm">{questionOf(mission, world)}</p>
      <Clues mission={mission} found={found} />
      {hints > 0 && (
        <ul className="grid gap-1 border-l-2 border-signal pl-2 text-muted">
          <li>{text.hints[mission.kind]}</li>
          {hints > 1 && next !== undefined && (
            <li>{text.hintFolder(splitPath(next).directory || messages.repositoryRoot)}</li>
          )}
        </ul>
      )}
      <p role="status" className="text-alert empty:hidden">
        {isWrong && wrongReason(mission, progress, pick, world)}
      </p>
      <button
        type="button"
        className={`${PRIMARY} truncate max-sm:sticky max-sm:-bottom-1`}
        disabled={pick === undefined || isKnown || isInQuestion || isWrong}
        onClick={() => {
          if (pick === undefined) return;
          changeMission(applyAttempt(progress, detective.answer(mission, found, pick), pick));
        }}
      >
        {pick === undefined
          ? text.selectFirst
          : isKnown
            ? text.alreadyFound
            : isInQuestion
              ? text.inQuestion
              : text.answerWith(shortName(world, pick))}
      </button>
      <p>
        <button
          type="button"
          className={SECONDARY}
          onClick={() => {
            if (hints < MAX_HINTS) changeMission({ hints: hints + 1 });
            else showAnswer();
          }}
        >
          {hints < MAX_HINTS ? text.askHint : text.showAnswer}
        </button>
      </p>
    </>
  );
}

function ClosedMission({
  world,
  detective,
  mission,
  progress,
}: {
  world: World;
  detective: DetectiveCase;
  mission: Mission;
  progress: MissionProgress;
}) {
  const { change } = useGame.getState();
  const { current, missions } = useGame((state) => state.game);
  return (
    <>
      <div role="status" className="grid gap-1">
        <p className="flex justify-between gap-3 text-base font-semibold">
          {progress.status === 'solved' ? text.solved : text.answerShown}
          <Stars count={starsOf(progress)} of={MAX_STARS} />
        </p>
        <p>{explanationOf(mission, progress.found, world)}</p>
      </div>
      <Clues mission={mission} found={progress.found} />
      <Evidence world={world} detective={detective} mission={mission} found={progress.found} />
      <button
        type="button"
        className={`${PRIMARY} max-sm:sticky max-sm:-bottom-1`}
        onClick={() => {
          change({ current: current + 1 });
        }}
      >
        {current + 1 < missions.length ? text.nextMission : text.seeResult}
      </button>
    </>
  );
}

function Result({ world }: { world: World }) {
  const { start } = useGame.getState();
  const { missions } = useGame((state) => state.game);
  const isGuide = missions.every(({ status }) => status === 'solved');
  const stars = missions.reduce((sum, mission) => sum + starsOf(mission), 0);
  return (
    <>
      <div>
        <p className="text-lg leading-tight font-semibold">
          {isGuide ? text.guideOf(world.snapshot.repository.name) : text.caseClosed}
        </p>
        <p className="text-muted">{isGuide ? text.guideMeaning : text.closedMeaning}</p>
      </div>
      <p className="text-base">{text.stars(stars, missions.length * MAX_STARS)}</p>
      <button
        type="button"
        className={PRIMARY}
        onClick={() => {
          start(missions.length);
        }}
      >
        {text.playAgain}
      </button>
    </>
  );
}

/** On a phone this is with the other settings, because the missions need the room. */
export function FogToggle() {
  const hasFog = useGame((state) => state.game.hasFog);
  const { change } = useGame.getState();
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <input
        type="checkbox"
        className="accent-signal"
        checked={hasFog}
        onChange={({ currentTarget }) => {
          change({ hasFog: currentTarget.checked });
        }}
      />
      {text.fog}
    </label>
  );
}

/** Missions about this repository. Every answer comes from the analysis and can be checked. */
export function Detective({ world }: { world: World }) {
  const game = useGame((state) => state.game);
  const { load, start, change, explore } = useGame.getState();
  const selected = useView((view) => view.selected);
  const detective = useMemo(
    () => createCase(world.snapshot.files, world.snapshot.dependencies, world.cycles),
    [world],
  );
  const count = detective.missions.length;
  const { isPlaying, current, missions } = game;

  useEffect(() => {
    load(world);
  }, [load, world]);
  useEffect(() => {
    if (isPlaying && selected !== undefined) explore(selected);
  }, [isPlaying, selected, explore]);

  if (count === 0) return null;
  const hasStarted = missions.length === count;
  if (!isPlaying || !hasStarted) {
    return (
      <button
        type="button"
        className={PRIMARY}
        onClick={() => {
          if (hasStarted) change({ isPlaying: true });
          else start(count);
        }}
      >
        {hasStarted ? text.resume : text.play}
      </button>
    );
  }

  const mission = detective.missions[current];
  const progress = missions[current];
  const View = progress?.status === 'open' ? OpenMission : ClosedMission;
  return (
    <section
      aria-label={text.title}
      className="grid max-h-[calc(100vh-7rem)] auto-rows-max w-96 max-w-full gap-2.5 overflow-y-auto rounded-xs bg-surface/95 p-3 max-sm:max-h-[36dvh] max-sm:w-full max-sm:gap-1.5"
    >
      <header className="flex items-center justify-between gap-3">
        <h2 className="text-muted">{mission ? text.missionOf(current + 1, count) : text.title}</h2>
        <button
          type="button"
          className={SECONDARY}
          onClick={() => {
            change({ isPlaying: false });
          }}
        >
          {text.leave}
        </button>
      </header>
      {mission && progress ? (
        <View
          key={current}
          world={world}
          detective={detective}
          mission={mission}
          progress={progress}
        />
      ) : (
        <Result world={world} />
      )}
      <div className="border-t border-line pt-2 text-xs text-muted max-sm:hidden">
        <FogToggle />
      </div>
    </section>
  );
}
