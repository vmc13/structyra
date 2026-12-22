declare const brand: unique symbol;

/**
 * A validated path inside a repository, as Git stores it: relative and separated by `/`.
 * It identifies a file. It is not safe to use as a filesystem path.
 */
export type RepositoryPath = string & { readonly [brand]: 'RepositoryPath' };

/** Returns the path unchanged when it is well formed, or `undefined` when it is not. */
export function parseRepositoryPath(raw: string): RepositoryPath | undefined {
  if (raw.includes('\0')) return undefined;
  const wellFormed = raw
    .split('/')
    .every((segment) => segment !== '' && segment !== '.' && segment !== '..');
  return wellFormed ? (raw as RepositoryPath) : undefined;
}
