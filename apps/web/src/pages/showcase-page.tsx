import { CITIES } from '../cities.js';
import { messages } from '../messages.js';
import { Screen } from './screen.js';

/** The first page of the public site, which has no server to analyse other repositories. */
export function ShowcasePage() {
  return (
    <Screen>
      <div>
        <h1 className="text-3xl leading-tight font-semibold">{messages.tagline}</h1>
        <p className="mt-2 text-base">{messages.showcaseIntroduction}</p>
      </div>
      <ul className="grid gap-2">
        {CITIES.map(({ id, repository, language }) => (
          <li key={id}>
            <a
              href={`/city/${id}`}
              className="flex items-baseline justify-between gap-4 rounded-xs border border-line bg-surface px-4 py-3 hover:border-signal"
            >
              <span className="text-base font-semibold">{repository}</span>
              <span className="text-muted">{language}</span>
            </a>
          </li>
        ))}
      </ul>
      <p>
        {messages.showcaseOwn}{' '}
        <a
          href="https://github.com/vmc13/structyra#try-it"
          className="text-flow hover:underline"
          target="_blank"
          rel="noreferrer"
        >
          {messages.showcaseHow}
        </a>
      </p>
    </Screen>
  );
}
