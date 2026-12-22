import type { AnalysisSummary } from '@structyra/contracts';
import { useEffect, useState } from 'react';
import { ApiFailure, fetchSnapshot, requestAnalysis, watchAnalysis } from '../api.js';
import { Explorer } from '../explorer.js';
import { messages } from '../messages.js';
import { createWorld, type World } from '../world.js';
import { Screen } from './screen.js';

const STEPS = ['queued', 'fetching', 'analysing', 'ready'] as const;

const codeOf = (error: unknown): keyof typeof messages.errors =>
  error instanceof ApiFailure ? error.code : 'internal';

export function AnalysisPage({ id }: { id: string }) {
  const [attempt, setAttempt] = useState(0);
  const [analysis, setAnalysis] = useState<AnalysisSummary>();
  const [world, setWorld] = useState<World>();
  const [problem, setProblem] = useState<keyof typeof messages.errors>();

  useEffect(() => {
    let isCurrent = true;
    const fail = (error: unknown): void => {
      console.error(error);
      if (isCurrent) setProblem(codeOf(error));
    };
    const stop = watchAnalysis(
      id,
      (latest) => {
        if (!isCurrent) return;
        setAnalysis(latest);
        const { owner, name } = latest.repository;
        document.title = `${owner}/${name} – Structyra`;
        if (latest.status === 'failed') setProblem(latest.errorCode ?? 'internal');
        if (latest.status !== 'ready') return;
        fetchSnapshot(id).then((snapshot) => {
          if (isCurrent) setWorld(createWorld(snapshot));
        }, fail);
      },
      fail,
    );
    return () => {
      isCurrent = false;
      stop();
    };
  }, [id, attempt]);

  const retry = async (): Promise<void> => {
    setProblem(undefined);
    try {
      if (analysis !== undefined) {
        const { owner, name } = analysis.repository;
        await requestAnalysis(`https://github.com/${owner}/${name}`, analysis.commitSha);
      }
      setAttempt(attempt + 1);
    } catch (error) {
      setProblem(codeOf(error));
    }
  };

  if (world !== undefined) return <Explorer world={world} isShared />;
  const current = STEPS.findIndex((step) => step === analysis?.status);
  return (
    <Screen>
      {analysis && (
        <div>
          <h1 className="text-2xl font-semibold wrap-anywhere">
            {analysis.repository.owner}/{analysis.repository.name}
          </h1>
          <p className="font-mono text-xs text-muted">{analysis.commitSha.slice(0, 7)}</p>
        </div>
      )}
      {problem === undefined ? (
        <ol aria-live="polite" className="grid gap-2 text-base">
          {STEPS.map((step, index) => (
            <li
              key={step}
              aria-current={index === current ? 'step' : undefined}
              className="flex items-center gap-3 text-muted aria-[current=step]:text-text"
            >
              <span
                aria-hidden
                className={`size-2.5 ${index < current ? 'bg-flow' : index === current ? 'bg-signal motion-safe:animate-pulse' : 'border border-muted'}`}
              />
              {messages.steps[step]}
            </li>
          ))}
        </ol>
      ) : (
        <div className="grid justify-items-start gap-3">
          <p role="alert" className="text-base">
            {messages.errors[problem]}
          </p>
          {problem !== 'not-found' && (
            <button
              type="button"
              className="rounded-xs bg-signal px-4 py-2 font-semibold text-ground hover:brightness-110"
              onClick={() => {
                void retry();
              }}
            >
              {messages.tryAgain}
            </button>
          )}
        </div>
      )}
      <a href="/" className="justify-self-start text-flow hover:underline">
        {messages.openAnother}
      </a>
    </Screen>
  );
}
