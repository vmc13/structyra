import { useState, type ReactNode } from 'react';
import { LENSES, type LensId } from '../lenses.js';
import { messages } from '../messages.js';
import { useView } from '../store.js';

const STORAGE_KEY = 'structyra.lens-panel';

export function LensPanel({ children }: { children: ReactNode }) {
  const lens = useView((view) => view.lens);
  const mode = useView((view) => view.mode);
  const isMoving = useView((view) => view.isMoving);
  const setMoving = useView((view) => view.setMoving);
  const setLens = useView((view) => view.setLens);
  const showWholeCity = useView((view) => view.showWholeCity);
  const [isOpen, setIsOpen] = useState(() => localStorage.getItem(STORAGE_KEY) !== 'closed');

  return (
    <details
      open={isOpen}
      onToggle={({ currentTarget }) => {
        setIsOpen(currentTarget.open);
        localStorage.setItem(STORAGE_KEY, currentTarget.open ? 'open' : 'closed');
      }}
      className="absolute bottom-4 left-4 max-h-[calc(100%-6rem)] overflow-y-auto rounded-xs bg-surface/95 open:w-60 max-sm:open:right-4 max-sm:open:w-auto"
    >
      <summary className="cursor-pointer px-3 py-2">
        <span className="text-muted">{messages.lens}</span>{' '}
        {!isOpen && messages.lenses[lens].toLowerCase()}
      </summary>
      <div className="flex flex-col gap-3 px-3 pb-3">
        <fieldset className="max-sm:flex max-sm:flex-wrap">
          <legend className="sr-only">{messages.lens}</legend>
          {(Object.keys(LENSES) as LensId[]).map((id) => (
            <label
              key={id}
              className="flex cursor-pointer items-center gap-2 rounded-xs border-l-2 border-transparent px-2 py-1 text-muted has-checked:border-signal has-checked:text-text has-focus-visible:outline-2 has-focus-visible:outline-signal"
            >
              <input
                type="radio"
                name="lens"
                className="sr-only"
                checked={lens === id}
                onChange={() => {
                  setLens(id);
                }}
              />
              {messages.lenses[id]}
            </label>
          ))}
        </fieldset>

        <div>
          <p className="mb-1.5 text-xs text-muted">{messages.lensHints[lens]}</p>
          <ul className="grid gap-1 text-xs max-sm:flex max-sm:flex-wrap max-sm:gap-x-3">
            {LENSES[lens].legend.map(({ label, color }) => (
              <li key={label} className="flex items-center gap-2">
                <span aria-hidden className="size-3" style={{ backgroundColor: color }} />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-1 border-t border-line pt-2 text-xs text-muted">
          <details>
            <summary className="cursor-pointer text-text">{messages.encodingTitle[mode]}</summary>
            <ul className="mt-1 grid gap-1">
              {messages.encoding[mode].map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </details>
          {children}
        </div>
        {mode === 'city' && (
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="accent-signal"
              checked={isMoving}
              onChange={({ currentTarget }) => {
                setMoving(currentTarget.checked);
              }}
            />
            {messages.movingTraffic}
          </label>
        )}
        <button
          type="button"
          className="rounded-xs border border-line px-2 py-1.5 hover:bg-line"
          onClick={showWholeCity}
        >
          {messages.resetView}
        </button>
      </div>
    </details>
  );
}
