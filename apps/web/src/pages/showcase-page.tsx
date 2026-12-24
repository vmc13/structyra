import { ApiFailure } from '../api.js';
import { pathOfRepository } from '../browser-analysis/index.js';
import { CITIES } from '../cities.js';
import { messages } from '../messages.js';
import { ImportPage } from './import-page.js';

const findCity = (url: string, ref?: string): Promise<string> => {
  const path = pathOfRepository(url, ref);
  return path === undefined ? Promise.reject(new ApiFailure('invalid-url')) : Promise.resolve(path);
};

/** The first page of the public site, where the browser does the analysis. */
export function ShowcasePage() {
  return (
    <ImportPage request={findCity}>
      <div className="grid gap-2">
        <h2>{messages.readyCities}</h2>
        <ul className="grid gap-2">
          {CITIES.map(({ id, repository, language }) => (
            <li key={id}>
              <a
                href={`/city/${id}`}
                className="flex items-baseline justify-between gap-4 rounded-xs border border-line bg-surface px-4 py-2 hover:border-signal"
              >
                <span className="font-semibold">{repository}</span>
                <span className="text-muted">{language}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </ImportPage>
  );
}
