import { describe, expect, it } from 'vitest';
import { parseGitHubUrl } from './index.js';

describe('parseGitHubUrl', () => {
  it.each([
    'https://github.com/colinhacks/zod',
    'https://github.com/colinhacks/zod/',
    'https://github.com/colinhacks/zod.git',
    'https://github.com/colinhacks/zod?tab=readme#top',
    '  github.com/colinhacks/zod ',
  ])('accepts %j', (url) => {
    expect(parseGitHubUrl(url)).toEqual({ owner: 'colinhacks', name: 'zod' });
  });

  it.each([
    '',
    'zod',
    'http://github.com/a/b',
    'git://github.com/a/b',
    'ssh://git@github.com/a/b',
    'file:///etc/passwd',
    'https://github.com.evil.test/a/b',
    'https://github.com@evil.test/a/b',
    'https://user:secret@github.com/a/b',
    'https://github.com:8443/a/b',
    'https://127.0.0.1/a/b',
    'https://github.com/a',
    'https://github.com/a/b/tree/main',
    'https://github.com/--upload-pack=x/b',
    'https://github.com/a/..%2f..',
    'https://github.com/a/$(id)',
    'https://github.com/a/.git',
  ])('rejects %j', (url) => {
    expect(parseGitHubUrl(url)).toBeUndefined();
  });
});
