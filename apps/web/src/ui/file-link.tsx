import type { RepositoryPath } from '@structyra/core';
import { messages } from '../messages.js';
import { useView } from '../store.js';
import { splitPath } from '../world.js';

/** Selects a file and takes the camera to it. */
export function FileLink({ path }: { path: RepositoryPath }) {
  const visit = useView((view) => view.visit);
  const { name, directory } = splitPath(path);
  return (
    <button
      type="button"
      className="block w-full min-w-0 text-left hover:underline"
      onClick={() => {
        visit(path);
      }}
    >
      <span className="block truncate">{name}</span>
      <span className="block truncate text-xs text-muted">
        {directory === '' ? messages.repositoryRoot : directory}
      </span>
    </button>
  );
}
