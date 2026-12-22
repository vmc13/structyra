import {
  analysisSchema,
  errorResponseSchema,
  parseSnapshot,
  type AnalysisSummary,
  type ErrorCode,
} from '@structyra/contracts';
import type { Snapshot } from '@structyra/core';

export class ApiFailure extends Error {
  constructor(readonly code: ErrorCode | 'unreachable') {
    super(code);
  }
}

async function requestJson(path: string, init?: RequestInit): Promise<unknown> {
  let body: unknown;
  let isOk: boolean;
  try {
    const response = await fetch(path, init);
    isOk = response.ok;
    body = await response.json();
  } catch {
    throw new ApiFailure('unreachable');
  }
  if (isOk) return body;
  const failure = errorResponseSchema.safeParse(body);
  throw new ApiFailure(failure.success ? failure.data.error.code : 'unreachable');
}

export async function requestAnalysis(url: string, ref?: string): Promise<AnalysisSummary> {
  const body = JSON.stringify({ url, ...(ref === undefined ? {} : { ref }) });
  const headers = { 'content-type': 'application/json' };
  return analysisSchema.parse(await requestJson('/v1/analyses', { method: 'POST', headers, body }));
}

export async function fetchAnalysis(id: string): Promise<AnalysisSummary> {
  return analysisSchema.parse(await requestJson(`/v1/analyses/${id}`));
}

export async function fetchSnapshot(id: string): Promise<Snapshot> {
  return parseSnapshot(await requestJson(`/v1/analyses/${id}/snapshot`));
}

/** Calls back with every change of status until the returned function is called. */
export function watchAnalysis(
  id: string,
  onChange: (analysis: AnalysisSummary) => void,
  onFailure: (error: unknown) => void,
): () => void {
  const events = new EventSource(`/v1/analyses/${id}/events`);
  events.onmessage = ({ data }: MessageEvent<string>) => {
    const analysis = analysisSchema.parse(JSON.parse(data));
    // Otherwise the browser would connect again when the server ends the stream.
    if (analysis.status === 'ready' || analysis.status === 'failed') events.close();
    onChange(analysis);
  };
  events.onerror = () => {
    // The browser reconnects after a lost connection, but gives up after an error response.
    if (events.readyState !== EventSource.CLOSED) return;
    fetchAnalysis(id).then(onChange, onFailure);
  };
  return () => {
    events.close();
  };
}
