import { useEffect, useState } from 'react';
import {
  analyzeInBrowser,
  type AnalysisRequest,
  type ProblemCode,
} from '../browser-analysis/index.js';
import { Explorer } from '../explorer.js';
import { messages } from '../messages.js';
import { createWorld, type World } from '../world.js';
import { Screen } from './screen.js';
import { Steps } from './steps.js';

const STEPS = ['fetching', 'analysing', 'ready'] as const;

/** Analyses a repository in the browser and shows its city. */
export function BrowserPage({ request }: { request: AnalysisRequest }) {
  const [step, setStep] = useState<(typeof STEPS)[number]>('fetching');
  const [note, setNote] = useState<string>();
  const [world, setWorld] = useState<World>();
  const [problem, setProblem] = useState<ProblemCode>();
  const { owner, name } = request.repository;

  useEffect(() => {
    document.title = `${owner}/${name} – Structyra`;
    return analyzeInBrowser(request, {
      onProgress(progress) {
        setStep(progress.type);
        setNote(
          progress.type === 'fetching'
            ? messages.readFiles(progress.done, progress.total)
            : undefined,
        );
      },
      onReady(snapshot) {
        // With the commit in the address, a shared link shows the same city later.
        history.replaceState(
          null,
          '',
          `/github/${owner}/${name}/${snapshot.commitSha}${location.hash}`,
        );
        setWorld(createWorld(snapshot));
      },
      onFailure: setProblem,
    });
  }, [request, owner, name]);

  if (world !== undefined) return <Explorer world={world} isShared />;
  return (
    <Screen>
      <h1 className="text-2xl font-semibold wrap-anywhere">
        {owner}/{name}
      </h1>
      {problem === undefined ? (
        <Steps steps={STEPS} current={step} note={note} />
      ) : (
        <p role="alert" className="text-base">
          {messages.errors[problem]}
        </p>
      )}
      <a href="/" className="justify-self-start text-flow hover:underline">
        {messages.openAnother}
      </a>
    </Screen>
  );
}
