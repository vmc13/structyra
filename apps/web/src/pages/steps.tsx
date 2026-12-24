import { messages } from '../messages.js';

type Step = keyof typeof messages.steps;

/** What an analysis has done, is doing and will do. */
export function Steps({
  steps,
  current,
  note,
}: {
  steps: readonly Step[];
  current: string | undefined;
  /** How far the current step is. */
  note?: string | undefined;
}) {
  const position = steps.findIndex((step) => step === current);
  return (
    <>
      <ol aria-live="polite" className="grid gap-2 text-base">
        {steps.map((step, index) => (
          <li
            key={step}
            aria-current={index === position ? 'step' : undefined}
            className="flex items-center gap-3 text-muted aria-[current=step]:text-text"
          >
            <span
              aria-hidden
              className={`size-2.5 ${index < position ? 'bg-flow' : index === position ? 'bg-signal motion-safe:animate-pulse' : 'border border-muted'}`}
            />
            {messages.steps[step]}
          </li>
        ))}
      </ol>
      {note !== undefined && <p className="text-muted">{note}</p>}
    </>
  );
}
