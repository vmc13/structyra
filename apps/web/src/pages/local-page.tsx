import { use } from 'react';
import { Explorer } from '../explorer.js';
import type { LoadResult } from '../load-snapshot.js';
import { messages } from '../messages.js';
import { LanguageButton } from '../ui/language-button.js';

/** Shows the file written by `pnpm analyze`, without the API. */
export function LocalPage({ loading }: { loading: Promise<LoadResult> }) {
  const result = use(loading);
  if (result.status === 'ready') return <Explorer world={result.world} />;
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
