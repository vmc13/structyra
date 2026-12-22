import type { FileAnalysis, RepositoryPath } from '@structyra/core';
import { useId, useMemo, useState } from 'react';
import { messages } from '../messages.js';
import { useView } from '../store.js';
import { splitPath } from '../world.js';

const MAX_RESULTS = 12;

/** Names that start with the query come first. Files whose name matches come before files that only match by directory. */
function findFiles(files: readonly FileAnalysis[], query: string): RepositoryPath[] {
  const wanted = query.trim().toLowerCase();
  if (wanted === '') return [];
  const byStart: RepositoryPath[] = [];
  const byName: RepositoryPath[] = [];
  const byPath: RepositoryPath[] = [];
  for (const { path } of files) {
    const lower = path.toLowerCase();
    const { name } = splitPath(lower);
    if (name.startsWith(wanted)) byStart.push(path);
    else if (name.includes(wanted)) byName.push(path);
    else if (lower.includes(wanted)) byPath.push(path);
  }
  return [...byStart, ...byName, ...byPath].slice(0, MAX_RESULTS);
}

export function Search({ files }: { files: readonly FileAnalysis[] }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();
  const visit = useView((view) => view.visit);
  const results = useMemo(() => findFiles(files, query), [files, query]);
  const isOpen = query.trim() !== '';

  const choose = (path: RepositoryPath | undefined): void => {
    if (path === undefined) return;
    visit(path);
    setQuery('');
  };

  return (
    <div className="relative w-full sm:w-80">
      <input
        type="search"
        role="combobox"
        aria-label={messages.search}
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          isOpen && results.length > 0 ? `${listId}-${String(active)}` : undefined
        }
        placeholder={messages.search}
        className="w-full rounded-xs border border-line bg-surface px-3 py-2 placeholder:text-muted"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            if (results.length > 0) setActive((active + step + results.length) % results.length);
          } else if (event.key === 'Enter') choose(results[active]);
          else if (event.key === 'Escape' && isOpen) {
            event.stopPropagation();
            setQuery('');
          }
        }}
      />
      {isOpen && (
        <ul
          id={listId}
          role="listbox"
          aria-label={messages.search}
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-[60vh] overflow-y-auto rounded-xs border border-line bg-surface py-1"
        >
          {results.length === 0 && <li className="px-3 py-1.5 text-muted">{messages.noResults}</li>}
          {results.map((path, index) => {
            const { name, directory } = splitPath(path);
            return (
              // The input keeps focus and handles the keyboard, as the combobox pattern requires.
              <li
                key={path}
                id={`${listId}-${String(index)}`}
                role="option"
                aria-selected={index === active}
                className="cursor-pointer px-3 py-1.5 aria-selected:bg-line"
                onPointerMove={() => {
                  setActive(index);
                }}
                onClick={() => {
                  choose(path);
                }}
              >
                <span className="block truncate">{name}</span>
                <span className="block truncate text-xs text-muted">{directory}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
