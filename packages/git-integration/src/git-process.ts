import { spawn } from 'node:child_process';
import { GitError } from './git-error.js';

const MAX_STDERR = 8_192;

/** Where a snapshot comes from. Only tests use `file`; the public API always builds `https`. */
export interface GitRemote {
  readonly url: string;
  readonly protocol: 'https' | 'file';
}

interface GitRun {
  readonly args: readonly string[];
  readonly protocol?: GitRemote['protocol'];
  readonly input?: string;
  readonly signal: AbortSignal;
}

/** Built from scratch, so no token, proxy credential or user setting reaches Git. */
function isolatedEnvironment(protocol: GitRemote['protocol'] | undefined): NodeJS.ProcessEnv {
  const inherited = ['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP', 'TMPDIR'];
  return {
    ...Object.fromEntries(inherited.map((key) => [key, process.env[key]])),
    LC_ALL: 'C',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_ATTR_NOSYSTEM: '1',
    GIT_TERMINAL_PROMPT: '0',
    GIT_NO_LAZY_FETCH: '1',
    GIT_NO_REPLACE_OBJECTS: '1',
    GIT_ALLOW_PROTOCOL: protocol ?? 'none',
  };
}

function toGitError(stderr: string): GitError {
  const cause = new Error(stderr.trim());
  if (/could not read Username|repository .* not found|does not appear to be a git/i.test(stderr)) {
    return new GitError('repository-not-found', 'The repository is private or does not exist.', {
      cause,
    });
  }
  if (/returned error: 30[1278]/.test(stderr)) {
    return new GitError('repository-moved', 'The repository was renamed. Use its current URL.', {
      cause,
    });
  }
  if (/not our ref|couldn't find remote ref/i.test(stderr)) {
    return new GitError('ref-not-found', 'The commit does not exist in this repository.', {
      cause,
    });
  }
  return new GitError('git-failed', 'Git could not read the repository.', { cause });
}

/** Turns an abort into the `GitError` that caused it, or into a timeout or cancellation. */
export function abortError(signal: AbortSignal): GitError {
  const reason: unknown = signal.reason;
  if (reason instanceof GitError) return reason;
  return reason instanceof DOMException && reason.name === 'TimeoutError'
    ? new GitError('timeout', 'Reading the repository took too long.', { cause: reason })
    : new GitError('cancelled', 'Reading the repository was cancelled.', { cause: reason });
}

function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) throw abortError(signal);
}

/** Streams standard output. Git is killed as soon as the consumer stops or the signal aborts. */
export async function* streamGit(run: GitRun): AsyncGenerator<Buffer, void, undefined> {
  throwIfAborted(run.signal);

  const child = spawn(
    'git',
    ['-c', 'core.hooksPath=/dev/null', '-c', 'http.followRedirects=false', ...run.args],
    { env: isolatedEnvironment(run.protocol), windowsHide: true, shell: false },
  );

  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
    if (stderr.length < MAX_STDERR) stderr += chunk;
  });
  const closed = new Promise<number | Error>((resolve) => {
    child.once('error', resolve);
    child.once('close', (code) => {
      resolve(code ?? -1);
    });
  });
  const kill = (): void => {
    child.kill('SIGKILL');
  };
  run.signal.addEventListener('abort', kill, { once: true });
  // Git may exit before reading all its input; its exit code reports the real problem.
  child.stdin.on('error', () => undefined);
  child.stdin.end(run.input ?? '');

  try {
    for await (const chunk of child.stdout) yield chunk as Buffer;
    const result = await closed;
    throwIfAborted(run.signal);
    if (result instanceof Error) {
      throw new GitError('git-failed', 'Git could not be started.', { cause: result });
    }
    if (result !== 0) throw toGitError(stderr);
  } finally {
    run.signal.removeEventListener('abort', kill);
    kill();
    await closed;
  }
}

export async function runGit(run: GitRun & { readonly maxOutput?: number }): Promise<string> {
  const maxOutput = run.maxOutput ?? 1_000_000;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of streamGit(run)) {
    size += chunk.length;
    if (size > maxOutput) throw new GitError('git-failed', 'Git returned too much data.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}
