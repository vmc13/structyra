import { useEffect } from 'react';
import { messages } from './messages.js';
import { CityScene } from './scene/city-scene.js';
import { useView } from './store.js';
import { CycleList } from './ui/cycle-list.js';
import { Inspector } from './ui/inspector.js';
import { SourceViewer } from './ui/source-viewer.js';
import { LensPanel } from './ui/lens-panel.js';
import { Search } from './ui/search.js';
import type { World } from './world.js';

export function Explorer({ world }: { world: World }) {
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

  const { repository, commitSha, files, otherFiles, dependencies, coverage } = world.snapshot;
  const internal = dependencies.filter(({ status }) => status !== 'external');
  const located = internal.filter(({ targets }) => targets.length === 1);

  return (
    <div className="relative h-full">
      <main className="absolute inset-0">
        <CityScene world={world} />
      </main>
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-x-4 gap-y-2 p-4 max-sm:flex-col *:pointer-events-auto">
        <div className="max-w-full min-w-0 rounded-xs bg-ground/85 px-3 py-1.5">
          <h1 className="truncate text-lg leading-tight font-semibold">
            {repository.owner}/{repository.name}
          </h1>
          <p className="text-muted">
            <span className="font-mono text-xs">{commitSha.slice(0, 7)}</span>{' '}
            {messages.files(files.length)}
          </p>
          <a href="/" className="text-flow hover:underline">
            {messages.openAnother}
          </a>
        </div>
        <Search files={[...world.places.keys()]} />
      </header>
      <LensPanel>
        <CycleList world={world} />
        <p>{messages.coverage(located.length, internal.length)}</p>
        <p>{messages.trees(otherFiles.length)}</p>
        {coverage.oversizedFiles > 0 && <p>{messages.oversizedFiles(coverage.oversizedFiles)}</p>}
      </LensPanel>
      <Inspector world={world} />
      <SourceViewer world={world} />
    </div>
  );
}
