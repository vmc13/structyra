export interface GitHubRepository {
  readonly owner: string;
  readonly name: string;
}

const OWNER = /^[a-z\d](?:[a-z\d-]{0,38})$/i;
const NAME = /^[\w.-]{1,100}$/;

/**
 * Accepts `https://github.com/owner/name` and nothing else, optionally without the scheme or with
 * `.git`. Callers rebuild the URL from the result, so no other part of the input survives.
 */
export function parseGitHubUrl(input: string): GitHubRepository | undefined {
  const trimmed = input.trim();
  const candidate = trimmed.startsWith('github.com/') ? `https://${trimmed}` : trimmed;
  if (!URL.canParse(candidate)) return undefined;

  const url = new URL(candidate);
  if (url.origin !== 'https://github.com' || url.username !== '' || url.password !== '') {
    return undefined;
  }

  const [owner, rawName, ...rest] = url.pathname.replace(/^\//, '').replace(/\/$/, '').split('/');
  const name = rawName?.replace(/\.git$/, '');
  if (owner === undefined || name === undefined || rest.length > 0) return undefined;
  if (!OWNER.test(owner) || !NAME.test(name) || name === '.' || name === '..') return undefined;
  return { owner, name };
}
