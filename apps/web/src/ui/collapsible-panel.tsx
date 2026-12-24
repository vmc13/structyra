import { useState, type ReactNode } from 'react';

/** A panel over the city that stays open or closed on the next visit. */
export function CollapsiblePanel({
  storageKey,
  isOpenAtFirst = true,
  title,
  closedNote,
  className,
  children,
}: {
  storageKey: string;
  isOpenAtFirst?: boolean;
  title: string;
  /** Shown beside the title while the panel is closed. */
  closedNote?: string;
  className: string;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(() => {
    const saved = localStorage.getItem(storageKey);
    return saved === null ? isOpenAtFirst : saved !== 'closed';
  });

  return (
    <details
      open={isOpen}
      onToggle={({ currentTarget }) => {
        // Also fires when the panel first appears open, which is not a choice to remember.
        if (currentTarget.open === isOpen) return;
        setIsOpen(currentTarget.open);
        localStorage.setItem(storageKey, currentTarget.open ? 'open' : 'closed');
      }}
      className={`absolute max-h-[calc(100%-6rem)] overflow-y-auto rounded-xs bg-surface/95 max-sm:max-h-[60dvh] max-sm:open:right-2 max-sm:open:w-auto ${className}`}
    >
      <summary className="cursor-pointer px-3 py-2">
        <span className="text-muted">{title}</span> {!isOpen && closedNote}
      </summary>
      {children}
    </details>
  );
}
