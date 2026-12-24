import { lazy, Suspense, useEffect, useRef } from 'react';
import { CityMap } from './map/city-map.js';
import { useGame } from './game.js';
import { messages } from './messages.js';
import { usePhone } from './phone.js';
import { useView } from './store.js';
import { CopyLink } from './ui/copy-link.js';
import { CycleList } from './ui/cycle-list.js';
import { Detective, FogToggle } from './ui/detective.js';
import { Inspector } from './ui/inspector.js';
import { SourceViewer } from './ui/source-viewer.js';
import { LanguageButton } from './ui/language-button.js';
import { Legend } from './ui/legend.js';
import { LensPanel } from './ui/lens-panel.js';
import { Search } from './ui/search.js';
import { syncViewWithAddress } from './view-link.js';
import { HAS_WEB_GL } from './web-gl.js';
import type { World } from './world.js';

const CityScene = lazy(() => import('./scene/city-scene.js'));

export function Explorer({ world, isShared = false }: { world: World; isShared?: boolean }) {
  useEffect(() => syncViewWithAddress(world), [world]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      // The search inside the viewer closes first, then the viewer, then the selection.
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const { source, closeSource, select } = useView.getState();
      if (source === undefined) select(undefined);
      else closeSource();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const mode = useView((view) => view.mode);
  const setMode = useView((view) => view.setMode);
  const isPhone = usePhone();
  const isPlaying = useGame((state) => state.game.isPlaying);
  const menu = useRef<HTMLDetailsElement>(null);
  const selected = useView((view) => view.selected);
  useEffect(() => {
    // The menu covers the building that a search in it has just found.
    if (menu.current) menu.current.open = false;
  }, [selected]);
  const { repository, commitSha, files, otherFiles, dependencies, coverage } = world.snapshot;
  const internal = dependencies.filter(({ status }) => status !== 'external');
  const located = internal.filter(({ targets }) => targets.length === 1);

  const title = `${repository.owner}/${repository.name}`;
  const search = <Search files={[...world.places.keys()]} />;
  const about = (
    <div>
      <p className="text-muted">
        <span className="font-mono text-xs">{commitSha.slice(0, 7)}</span>{' '}
        {messages.files(files.length)}
      </p>
      <p className="flex flex-wrap gap-x-4">
        <a href="/" className="text-flow hover:underline">
          {messages.openAnother}
        </a>
        {HAS_WEB_GL && (
          <button
            type="button"
            className="text-flow hover:underline"
            onClick={() => {
              setMode(mode === 'map' ? 'city' : 'map');
            }}
          >
            {messages.switchTo[mode === 'map' ? 'city' : 'map']}
          </button>
        )}
        {isShared && <CopyLink />}
        <LanguageButton />
      </p>
      {!HAS_WEB_GL && <p className="text-xs text-muted">{messages.noWebGl}</p>}
    </div>
  );

  return (
    <div className="relative h-full">
      <main className="absolute inset-0">
        {mode === 'map' ? (
          <CityMap world={world} />
        ) : (
          <Suspense fallback={<p className="grid h-full place-items-center">{messages.loading}</p>}>
            <CityScene world={world} />
          </Suspense>
        )}
      </main>
      {isPhone ? (
        <details
          ref={menu}
          className="absolute inset-x-2 top-2 z-20 rounded-xs bg-ground/85 open:bg-surface"
        >
          <summary className="cursor-pointer truncate px-3 py-2 font-semibold">{title}</summary>
          <div className="grid gap-3 px-3 pb-3">
            {about}
            {search}
          </div>
        </details>
      ) : (
        <header className="pointer-events-none absolute inset-x-0 top-0 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-2 p-4 *:pointer-events-auto *:justify-self-start xl:grid-cols-[auto_1fr_auto]">
          <div className="max-w-full min-w-0 rounded-xs bg-ground/85 px-3 py-1.5">
            <h1 className="truncate text-lg leading-tight font-semibold">{title}</h1>
            {about}
          </div>
          {search}
          <div className="max-w-full xl:col-start-2 xl:row-start-1 xl:justify-self-center">
            <Detective world={world} />
          </div>
        </header>
      )}
      <Legend />
      <LensPanel>
        <CycleList world={world} />
        <p>{messages.coverage(located.length, internal.length)}</p>
        <p>{messages.trees(otherFiles.length)}</p>
        {isPhone && isPlaying && <FogToggle />}
        {coverage.oversizedFiles > 0 && <p>{messages.oversizedFiles(coverage.oversizedFiles)}</p>}
      </LensPanel>
      {isPhone ? (
        <div className="pointer-events-none absolute inset-x-2 bottom-2 z-10 grid gap-2 *:pointer-events-auto">
          <Inspector world={world} />
          <Detective world={world} />
        </div>
      ) : (
        <Inspector world={world} />
      )}
      <SourceViewer world={world} />
    </div>
  );
}
