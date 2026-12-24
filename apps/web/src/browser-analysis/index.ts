/** Analyses a repository inside the browser, for the public site, which has no server (ADR 0016). */
import { parseSnapshot } from '@structyra/contracts';
import type { Snapshot } from '@structyra/core';
import { parseGitHubUrl } from '@structyra/git-integration/github-url';
import type { ProblemCode } from './github.js';
import type { AnalysisMessage, AnalysisRequest } from './worker.js';

export type { ProblemCode };
export type { AnalysisRequest };

const TIMEOUT_MS = 180_000;

/** The address of the page that analyses this repository, or `undefined` for other addresses. */
export function pathOfRepository(url: string, ref?: string): string | undefined {
  const repository = parseGitHubUrl(url);
  if (repository === undefined) return undefined;
  const query = ref === undefined ? '' : `?${new URLSearchParams({ ref }).toString()}`;
  return `/github/${repository.owner}/${repository.name}${query}`;
}

export function requestOfPath(pathname: string, search: string): AnalysisRequest | undefined {
  const [, owner, name, sha] =
    /^\/github\/([^/]+)\/([^/]+)(?:\/([\da-f]{40}))?\/?$/.exec(pathname) ?? [];
  if (owner === undefined || name === undefined) return undefined;
  const repository = parseGitHubUrl(`https://github.com/${owner}/${name}`);
  const ref = sha ?? (new URLSearchParams(search).get('ref') || undefined);
  return repository && { repository, ref };
}

export interface AnalysisEvents {
  onProgress(message: Extract<AnalysisMessage, { type: 'fetching' | 'analysing' }>): void;
  onReady(snapshot: Snapshot): void;
  onFailure(code: ProblemCode): void;
}

/** Returns a function that stops the analysis. */
export function analyzeInBrowser(request: AnalysisRequest, events: AnalysisEvents): () => void {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  const stop = (): void => {
    clearTimeout(timer);
    worker.terminate();
  };
  const fail = (code: ProblemCode): void => {
    stop();
    events.onFailure(code);
  };
  const timer = setTimeout(() => {
    fail('timeout');
  }, TIMEOUT_MS);
  worker.onerror = (error) => {
    console.error(error);
    fail('analysis-failed');
  };
  worker.onmessage = ({ data }: MessageEvent<AnalysisMessage>) => {
    if (data.type === 'failed') fail(data.code);
    else if (data.type !== 'ready') events.onProgress(data);
    else {
      stop();
      let snapshot: Snapshot;
      try {
        snapshot = parseSnapshot(data.snapshot);
      } catch (error) {
        console.error(error);
        events.onFailure('analysis-failed');
        return;
      }
      events.onReady(snapshot);
    }
  };
  worker.postMessage(request);
  return stop;
}
