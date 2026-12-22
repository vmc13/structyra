/**
 * Parses hostile source code. Runs as a child process that cannot write files, start programs or see
 * the environment. See `isolated-analyzer.ts`.
 */
import { createRepositoryAnalyzer, type RepositoryAnalyzer } from '@structyra/analyzer';
import type { AnalysisMessage } from './isolated-analyzer.js';

let analyzer: Promise<RepositoryAnalyzer> | undefined;

async function handle(message: AnalysisMessage): Promise<void> {
  if (message.type === 'start') {
    analyzer = createRepositoryAnalyzer(message.paths);
    return;
  }
  const ready = await analyzer;
  if (message.type === 'file') ready?.add(message.path, message.bytes);
  else {
    process.send?.(ready?.finish(), () => {
      process.disconnect();
    });
  }
}

process.on('message', (message: AnalysisMessage) => {
  // An unexpected error ends the process, and the parent reports the failure.
  handle(message).catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
});
