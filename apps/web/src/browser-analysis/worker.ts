/** Reads and analyses one repository away from the page. The code is parsed and never executed. */
import { createRepositoryAnalyzer } from '@structyra/analyzer';
import type { GitHubRepository } from '@structyra/git-integration/github-url';
import { GitHubProblem, listFiles, readFiles, resolveCommit, type ProblemCode } from './github.js';

export interface AnalysisRequest {
  readonly repository: GitHubRepository;
  readonly ref: string | undefined;
}
export type AnalysisMessage =
  | { readonly type: 'fetching'; readonly done: number; readonly total: number }
  | { readonly type: 'analysing' }
  | { readonly type: 'ready'; readonly snapshot: object }
  | { readonly type: 'failed'; readonly code: ProblemCode };

const send = (message: AnalysisMessage): void => {
  self.postMessage(message);
};

async function analyze({ repository, ref }: AnalysisRequest): Promise<void> {
  const commitSha = await resolveCommit(repository, ref);
  const { paths, wanted } = await listFiles(repository, commitSha);
  const contents = await readFiles(repository, commitSha, wanted, (done) => {
    send({ type: 'fetching', done, total: wanted.length });
  });
  send({ type: 'analysing' });
  const analyzer = await createRepositoryAnalyzer(paths);
  wanted.forEach((file, index) => {
    for (const path of file.paths) analyzer.add(path, contents[index]);
  });
  const analysis = analyzer.finish();
  send({ type: 'ready', snapshot: { ...analysis, schemaVersion: 2, repository, commitSha } });
}

self.onmessage = ({ data }: MessageEvent<AnalysisRequest>) => {
  analyze(data).catch((error: unknown) => {
    console.error(error);
    send({
      type: 'failed',
      code: error instanceof GitHubProblem ? error.code : 'analysis-failed',
    });
  });
};
