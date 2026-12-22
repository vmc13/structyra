import type { RepositoryPath } from '@structyra/core';
import { LENSES, type LensId } from './lenses.js';
import { useView, type ViewState } from './store.js';
import type { World } from './world.js';

type SharedView = Pick<ViewState, 'selected' | 'lens' | 'source' | 'mode'>;

/** What someone is looking at, for the part of the address after `#`. */
export function writeLink({ selected, lens, source, mode }: SharedView): string {
  const link = new URLSearchParams();
  if (selected !== undefined) link.set('file', selected);
  if (lens !== 'language') link.set('lens', lens);
  if (mode === 'map') link.set('view', 'map');
  if (source !== undefined) link.set('source', source.path);
  if (source?.line !== undefined) link.set('line', String(source.line));
  return link.toString().replaceAll('%2F', '/');
}

const isLens = (value: string | null): value is LensId =>
  value !== null && Object.hasOwn(LENSES, value);

/**
 * Ignores anything that this city does not have, because anyone can write a link. Without a mode in
 * the link, people keep their own.
 */
export function readLink(hash: string, { places, files }: World): Partial<SharedView> {
  const link = new URLSearchParams(hash.replace(/^#/, ''));
  const find = (name: string, known: { has(path: RepositoryPath): boolean }) => {
    const path = link.get(name) as RepositoryPath | null;
    return path !== null && known.has(path) ? path : undefined;
  };
  const lens = link.get('lens');
  const code = find('source', files);
  const line = Number(link.get('line'));
  return {
    ...(link.get('view') === 'map' ? { mode: 'map' } : {}),
    selected: find('file', places),
    lens: isLens(lens) ? lens : 'language',
    source: code && { path: code, ...(Number.isSafeInteger(line) && line > 0 ? { line } : {}) },
  };
}

/** Keeps the address and the view equal until the returned function is called. */
export function syncViewWithAddress(world: World): () => void {
  const write = (): void => {
    const link = writeLink(useView.getState());
    const { pathname, search } = location;
    history.replaceState(null, '', pathname + search + (link === '' ? '' : `#${link}`));
  };
  const read = (): void => {
    const view = readLink(location.hash, world);
    useView.setState({
      ...view,
      ...(view.selected === undefined ? {} : { destination: { path: view.selected } }),
    });
    write();
  };
  read();
  window.addEventListener('hashchange', read);
  const unsubscribe = useView.subscribe((view, previous) => {
    if (writeLink(view) !== writeLink(previous)) write();
  });
  return () => {
    window.removeEventListener('hashchange', read);
    unsubscribe();
  };
}
