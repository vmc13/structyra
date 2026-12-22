import { parseSnapshot } from '@structyra/contracts';
import { createWorld, type World } from './world.js';

export type LoadResult =
  | { readonly status: 'ready'; readonly world: World }
  | { readonly status: 'missing' }
  | { readonly status: 'invalid' };

/** Opens the snapshot written by `pnpm analyze`. The API will replace this file. */
export async function loadSnapshot(): Promise<LoadResult> {
  const response = await fetch('/local/snapshot.json');
  // The development server answers unknown paths with the page itself.
  const isJson = response.headers.get('content-type')?.includes('json') ?? false;
  if (!response.ok || !isJson) return { status: 'missing' };
  try {
    return { status: 'ready', world: createWorld(parseSnapshot(await response.json())) };
  } catch (error) {
    console.error(error);
    return { status: 'invalid' };
  }
}
