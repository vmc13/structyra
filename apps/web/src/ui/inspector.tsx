import type { Dependency, DependencyStatus, RepositoryPath } from '@structyra/core';
import { useMemo, useState, type ReactNode } from 'react';
import { messages } from '../messages.js';
import { useView } from '../store.js';
import { sourceUrl, splitPath, type World } from '../world.js';
import { FileLink } from './file-link.js';

const DASHES: Readonly<Record<DependencyStatus, string | undefined>> = {
  verified: undefined,
  inferred: '4 3',
  ambiguous: '1.5 3',
  unresolved: '7 20',
  external: '1.5 3',
};

/** The same line styles as in the city, so that status never depends on colour alone. */
function StatusMark({ status }: { status: DependencyStatus }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
      <svg aria-hidden width="20" height="6">
        <line
          x2="20"
          y1="3"
          y2="3"
          strokeWidth="2"
          strokeDasharray={DASHES[status]}
          className={status === 'unresolved' ? 'stroke-alert' : 'stroke-flow'}
        />
      </svg>
      {messages.status[status]}
    </span>
  );
}

function Fact({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-mono text-base">{value === undefined ? '–' : messages.number(value)}</dd>
    </div>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <details open={count > 0 && count <= 40} className="border-t border-line py-2">
      <summary className="cursor-pointer py-1 font-semibold">
        {title} <span className="text-xs font-normal text-muted">{count}</span>
      </summary>
      {count === 0 ? <p className="text-muted">{messages.nothing}</p> : children}
    </details>
  );
}

interface ReferenceProps {
  dependency: Dependency;
  /** Files at the other end that exist in the city. */
  ends: readonly RepositoryPath[];
}

function Reference({ dependency, ends }: ReferenceProps) {
  const openSource = useView((view) => view.openSource);
  return (
    <li className="py-1.5">
      {ends.length === 0 ? (
        <p className="truncate font-mono text-xs">{dependency.specifier}</p>
      ) : (
        ends.map((path) => <FileLink key={path} path={path} />)
      )}
      <div className="flex items-center justify-between gap-2">
        <StatusMark status={dependency.status} />
        <button
          type="button"
          className="text-xs text-muted hover:text-text hover:underline"
          onClick={() => {
            openSource(dependency.from, dependency.line);
          }}
        >
          {messages.atLine(dependency.line)}
        </button>
      </div>
    </li>
  );
}

const PAGE = 60;

function ReferenceList(props: {
  world: World;
  dependencies: readonly Dependency[];
  endsOf: (dependency: Dependency) => readonly RepositoryPath[];
}) {
  const [shown, setShown] = useState(PAGE);
  const { world, dependencies, endsOf } = props;
  return (
    <>
      <ul>
        {dependencies.slice(0, shown).map((dependency, index) => (
          <Reference
            // References have no identity of their own, and this list is never reordered.
            key={index}
            dependency={dependency}
            ends={endsOf(dependency).filter((path) => world.places.has(path))}
          />
        ))}
      </ul>
      {dependencies.length > shown && (
        <button
          type="button"
          className="mt-1 w-full rounded-xs border border-line py-1.5 hover:bg-line"
          onClick={() => {
            setShown(shown + PAGE);
          }}
        >
          {messages.showMore(dependencies.length - shown)}
        </button>
      )}
    </>
  );
}

export function Inspector({ world }: { world: World }) {
  const selected = useView((view) => view.selected);
  // Remounting per file resets scrolling, open sections and paging.
  return selected === undefined ? null : <Details key={selected} world={world} path={selected} />;
}

function Details({ world, path }: { world: World; path: RepositoryPath }) {
  const select = useView((view) => view.select);
  const openSource = useView((view) => view.openSource);
  const [isExpanded, setIsExpanded] = useState(false);
  const file = world.files.get(path);

  const { dependencies } = world;
  const { name, directory } = splitPath(path);
  const outgoing = dependencies.outgoing(path);
  const incoming = dependencies.incoming(path);
  const symbols = file?.syntax?.symbols ?? [];
  const cycle = useMemo(() => world.cycles.shortestThrough(path), [world, path]);
  const cycleSize = world.cycles.groupOf(path)?.length ?? 0;

  return (
    <aside
      aria-label={name}
      className="z-10 overflow-y-auto rounded-xs bg-surface max-sm:max-h-[45dvh] max-sm:px-3 max-sm:py-2 sm:absolute sm:top-18 sm:right-4 sm:bottom-4 sm:w-80 sm:p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base leading-tight font-semibold wrap-anywhere">{name}</h2>
          <p className="text-xs text-muted wrap-anywhere">{directory}</p>
        </div>
        <button
          type="button"
          aria-expanded={isExpanded}
          className="ml-auto h-8 shrink-0 text-flow hover:underline sm:hidden"
          onClick={() => {
            setIsExpanded(!isExpanded);
          }}
        >
          {isExpanded ? messages.hideDetails : messages.showDetails}
        </button>
        <button
          type="button"
          aria-label={messages.close}
          className="-mt-1 -mr-1 size-8 max-sm:mt-0 shrink-0 rounded-xs text-lg text-muted hover:bg-line hover:text-text"
          onClick={() => {
            select(undefined);
          }}
        >
          ×
        </button>
      </div>

      <div className={isExpanded ? '' : 'max-sm:hidden'}>
        {file === undefined ? (
          <p className="my-3 text-muted">{messages.notCode}</p>
        ) : (
          <dl className="my-3 grid grid-cols-2 gap-2">
            <Fact label={messages.linesOfCode} value={file.codeLines} />
            <Fact label={messages.complexity} value={file.syntax?.complexity} />
            <Fact label={messages.usedBy} value={file.syntax && dependencies.fanIn(path)} />
            <Fact label={messages.uses} value={file.syntax && dependencies.fanOut(path)} />
          </dl>
        )}
        {file && file.syntax === undefined && (
          <p className="mb-3 text-muted">{messages.languageNotParsed(file.language)}</p>
        )}
        {file?.syntax?.hasErrors === true && (
          <p className="mb-3 text-alert">{messages.parseErrors}</p>
        )}
        <div className="mb-3 flex gap-4">
          {file && (
            <button
              type="button"
              className="text-flow hover:underline"
              onClick={() => {
                openSource(path);
              }}
            >
              {messages.readSource}
            </button>
          )}
          <a
            className="text-flow hover:underline"
            href={sourceUrl(world, path)}
            target="_blank"
            rel="noreferrer"
          >
            {messages.openSource}
          </a>
        </div>

        {cycle.length > 0 && (
          <Section title={messages.shortestCycle} count={cycle.length}>
            <p className="text-xs text-muted">{messages.cycleExplanation(cycleSize)}</p>
            <ReferenceList world={world} dependencies={cycle} endsOf={({ targets }) => targets} />
          </Section>
        )}
        {file && (
          <Section title={messages.uses} count={outgoing.length}>
            <ReferenceList
              world={world}
              dependencies={outgoing}
              endsOf={({ targets }) => targets}
            />
          </Section>
        )}
        <Section title={messages.usedBy} count={incoming.length}>
          <ReferenceList world={world} dependencies={incoming} endsOf={({ from }) => [from]} />
        </Section>
        {file && (
          <Section title={messages.symbols} count={symbols.length}>
            <ul>
              {symbols.map((symbol) => (
                <li key={`${String(symbol.line)}:${symbol.name}`} className="flex gap-2 py-0.5">
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate text-left font-mono text-xs leading-5 hover:underline"
                    onClick={() => {
                      openSource(path, symbol.line);
                    }}
                  >
                    {symbol.name}
                  </button>
                  <span className="text-xs text-muted">
                    {messages.lines(symbol.endLine - symbol.line + 1)}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </aside>
  );
}
