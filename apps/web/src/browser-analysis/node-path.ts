/** The part of `node:path` that the analyzer uses, for the browser. Tested against the original. */
function normalize(path: string): string {
  const isAbsolute = path.startsWith('/');
  const segments: string[] = [];
  for (const segment of path.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment !== '..') segments.push(segment);
    else if (segments.length > 0 && segments.at(-1) !== '..') segments.pop();
    else if (!isAbsolute) segments.push('..');
  }
  const joined = segments.join('/');
  if (joined === '') return isAbsolute ? '/' : path.endsWith('/') ? './' : '.';
  return `${isAbsolute ? '/' : ''}${joined}${path.endsWith('/') ? '/' : ''}`;
}

const withoutEndSlashes = (path: string): string => path.replace(/(?<=[^/])\/+$/, '');

export const posix = {
  normalize,
  join: (...parts: string[]): string => normalize(parts.filter(Boolean).join('/')),
  /** Unlike the original, there is no current directory. The analyzer always starts from its root. */
  resolve: (...parts: string[]): string => {
    const start = Math.max(
      0,
      parts.findLastIndex((part) => part.startsWith('/')),
    );
    return withoutEndSlashes(normalize(`/${parts.slice(start).join('/')}`));
  },
  dirname: (path: string): string => {
    const trimmed = withoutEndSlashes(path);
    const end = trimmed.lastIndexOf('/');
    return end === -1 ? '.' : trimmed.slice(0, end) || '/';
  },
  basename: (path: string): string => {
    const trimmed = withoutEndSlashes(path);
    return trimmed.slice(trimmed.lastIndexOf('/') + 1);
  },
};
