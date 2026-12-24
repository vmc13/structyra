import { use, useEffect } from 'react';
import { Explorer } from '../explorer.js';
import type { LoadResult } from '../load-snapshot.js';
import { messages } from '../messages.js';
import { LanguageButton } from '../ui/language-button.js';

/** Shows a snapshot file, without the API. */
export function LocalPage({
  loading,
  isShared = false,
}: {
  loading: Promise<LoadResult>;
  isShared?: boolean;
}) {
  const result = use(loading);
  const repository = result.status === 'ready' ? result.world.snapshot.repository : undefined;
  useEffect(() => {
    if (repository) document.title = `${repository.owner}/${repository.name} – Structyra`;
  }, [repository]);
  if (result.status === 'ready') return <Explorer world={result.world} isShared={isShared} />;
  return (
    <main className="mx-auto flex h-full max-w-xl flex-col justify-center gap-3 px-6">
      <h1 className="text-2xl font-semibold">{messages.noSnapshotTitle}</h1>
      <p className="text-muted">
        {result.status === 'invalid' ? messages.invalidSnapshot : messages.noSnapshotBody}
      </p>
      <code className="rounded-xs bg-surface px-3 py-2 font-mono select-all">
        {messages.noSnapshotCommand}
      </code>
      <p>
        <LanguageButton />
      </p>
    </main>
  );
}
