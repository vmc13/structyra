import { fork } from 'node:child_process';
import { join } from 'node:path';
import type { RepositoryPath } from '@structyra/core';

export type AnalysisMessage =
  | { readonly type: 'start'; readonly paths: readonly RepositoryPath[] }
  | {
      readonly type: 'file';
      readonly path: RepositoryPath;
      readonly bytes: Uint8Array | undefined;
    }
  | { readonly type: 'finish' };

const ROOT = join(import.meta.dirname, '../../..');
/** Only the program itself. In particular, not the root folder, which may hold an `.env` file. */
const READABLE = ['node_modules', 'packages', 'apps/worker'].map((path) => join(ROOT, path));
const MEMORY_MB = 2048;

export interface IsolatedAnalyzer {
  add(path: RepositoryPath, bytes: Uint8Array | undefined): Promise<void>;
  /** The result comes from a process that handled hostile input, so it must be validated. */
  finish(): Promise<unknown>;
  /** Ends the process if it is still running. */
  stop(): void;
}

export function startIsolatedAnalyzer(
  paths: readonly RepositoryPath[],
  entry = join(import.meta.dirname, 'analysis-process.js'),
): IsolatedAnalyzer {
  const child = fork(entry, {
    execArgv: [
      `--max-old-space-size=${String(MEMORY_MB)}`,
      '--permission',
      ...READABLE.map((path) => `--allow-fs-read=${path}`),
    ],
    env: {},
    serialization: 'advanced',
    stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
  });

  let errorOutput = '';
  child.stderr?.on('data', (chunk: Buffer) => {
    errorOutput = (errorOutput + chunk.toString()).slice(-4000);
  });

  const result = new Promise<unknown>((resolve, reject) => {
    child.once('message', resolve);
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      const reason = `The analysis process ended early (${String(signal ?? code)})`;
      reject(new Error(reason, { cause: errorOutput }));
    });
  });
  // The failure is reported by whichever call is waiting, or not at all after `stop`.
  result.catch(() => undefined);

  // Waiting for each message keeps files from piling up in memory.
  const send = (message: AnalysisMessage): Promise<unknown> =>
    Promise.race([
      result,
      new Promise<void>((resolve) => {
        // A failed delivery means that the process ended, which `result` reports.
        child.send(message, (error) => {
          if (error === null) resolve();
        });
      }),
    ]);

  const started = send({ type: 'start', paths });
  started.catch(() => undefined);

  return {
    async add(path, bytes) {
      await started;
      await send({ type: 'file', path, bytes });
    },
    async finish() {
      await started;
      await send({ type: 'finish' });
      return result;
    },
    stop() {
      child.kill('SIGKILL');
    },
  };
}
