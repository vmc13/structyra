import type { ReactNode } from 'react';
import { TREE_COLOR } from '../lenses.js';
import { messages, type LegendIcon } from '../messages.js';
import { useView } from '../store.js';
import { CollapsiblePanel } from './collapsible-panel.js';

const WALL = '#2b3a4c';
const NEON = '#6fc2ae';
const LIT = '#ffd58a';
const ROAD = '#3a4058';

/** Small drawings of what is on the screen, on a 24 by 24 grid. */
const ICONS: Readonly<Record<LegendIcon, ReactNode>> = {
  building: (
    <g fill={WALL} stroke={NEON}>
      <path d="M8.5 21.5v-19h7v19z" />
      <path d="M1.5 21.5v-6l3.5-3 3.5 3v6zM15.5 21.5v-11h7v11z" />
    </g>
  ),
  windows: (
    <>
      <path d="M4.5 2.5h15v19h-15z" fill={WALL} />
      <path d="M7 5h4v4H7zM13 10h4v4h-4zM7 15h4v4H7zM13 5h4v4h-4z" fill={LIT} />
      <path d="M7 10h4v4H7zM13 15h4v4h-4z" fill="#11191b" />
    </>
  ),
  neon: (
    <>
      <path d="M5 21V6h14v15" fill={WALL} stroke={NEON} strokeWidth="2" />
      <path d="M3 5h18" stroke={NEON} strokeWidth="4" />
    </>
  ),
  tree: (
    <>
      <path d="M11 18h2v4h-2z" fill="#6b5648" />
      <path d="M12 2l5 7h-2.5l4.5 9H5l4.5-9H7z" fill={TREE_COLOR} />
    </>
  ),
  street: (
    <>
      <path d="M8.5 2h7L22 22H2z" fill={ROAD} />
      <path d="M12 4v3M12 10v4M12 17v5" stroke="#ece5d6" strokeWidth="1.5" />
    </>
  ),
  car: (
    <>
      <path d="M6 12l2-5h7l3 5z" fill="#1b2740" stroke="#a8b4c9" />
      <path d="M2 12h20v6H2z" fill="#7f8da8" />
      <path d="M20 13h2v2h-2z" fill="#fff" />
      <path d="M2 13h2v2H2z" fill="#ff2440" />
      <circle cx="7" cy="18" r="2.5" fill="#11191b" stroke="#a8b4c9" />
      <circle cx="17" cy="18" r="2.5" fill="#11191b" stroke="#a8b4c9" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="5" r="3" fill="#c79a7d" />
      <path d="M8 9h8v7H8z" fill="#d9698f" />
      <path d="M9 16h6v6H9z" fill="#5b6796" />
    </>
  ),
  lines: (
    <g fill="none" strokeWidth="2">
      <path d="M3 11C7 2 17 2 21 11" stroke="#6fc2ae" />
      <path d="M3 20c4-9 14-9 18 0" stroke="#ece5d6" />
    </g>
  ),
  scenery: (
    <>
      <circle cx="16" cy="9" r="4" fill="#d9698f" />
      <path d="M1 20l7-10 5 7 3-4 7 7z" fill="#5a4a78" />
    </>
  ),
  square: <path d="M4 4h16v16H4z" fill={NEON} />,
  circle: <circle cx="12" cy="12" r="6" fill={TREE_COLOR} />,
};

/** Says what everything on the screen stands for. */
export function Legend() {
  const mode = useView((view) => view.mode);
  const hasSelection = useView((view) => view.selected !== undefined);

  // The inspector opens on the right, so the legend moves beside it where there is room. It starts
  // closed there, because the camera has just moved to the building behind it.
  const besideInspector = mode === 'city' ? 'right-88 max-lg:hidden' : 'right-88 max-2xl:hidden';
  return (
    <CollapsiblePanel
      key={String(hasSelection)}
      storageKey={hasSelection ? 'structyra.legend-beside-file' : 'structyra.legend'}
      isOpenAtFirst={!hasSelection && window.innerWidth >= 1024}
      title={messages.legendTitle[mode]}
      className={`bottom-4 open:w-72 max-sm:top-14 max-sm:bottom-auto max-sm:open:left-2 max-sm:open:z-10 ${hasSelection ? besideInspector : 'right-4 max-sm:right-2'}`}
    >
      <dl className="grid grid-cols-[1.5rem_1fr] gap-x-3 gap-y-2.5 px-3 pb-3 text-xs">
        {messages.legend[mode].map(({ icon, name, meaning }) => (
          <div key={name} className="col-span-2 grid grid-cols-subgrid">
            <svg aria-hidden viewBox="0 0 24 24" className="row-span-2 size-6">
              {ICONS[icon]}
            </svg>
            <dt className="font-semibold">{name}</dt>
            <dd className="text-muted">{meaning}</dd>
          </div>
        ))}
      </dl>
    </CollapsiblePanel>
  );
}
