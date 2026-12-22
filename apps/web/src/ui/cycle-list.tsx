import { messages } from '../messages.js';
import { useView } from '../store.js';
import { splitPath, type World } from '../world.js';

/** Every group of files that depend on each other, shown while the city is coloured by cycles. */
export function CycleList({ world }: { world: World }) {
  const lens = useView((view) => view.lens);
  const visit = useView((view) => view.visit);
  if (lens !== 'cycles') return null;
  const { groups } = world.cycles;
  if (groups.length === 0) return <p>{messages.noCycles}</p>;
  return (
    <ul aria-label={messages.lenses.cycles} className="max-h-40 overflow-y-auto">
      {groups.map((group) => {
        const [first] = group;
        if (first === undefined) return null;
        const { name, directory } = splitPath(first);
        return (
          <li key={first}>
            <button
              type="button"
              title={first}
              className="block w-full truncate py-1 text-left hover:text-text hover:underline"
              onClick={() => {
                visit(first);
              }}
            >
              <span className="text-text">{messages.cycleGroup(group.length)}</span>{' '}
              {directory === '' ? name : `${splitPath(directory).name}/${name}`}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
