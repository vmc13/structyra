import { BLOCK_MAX_LINES, HOUSE_MAX_LINES } from '@structyra/city-engine';

/** Every string shown to people, in one place so it can be translated later. */
const number = new Intl.NumberFormat('en');
const plural = (count: number, one: string, many = `${one}s`): string =>
  `${number.format(count)} ${count === 1 ? one : many}`;

export const messages = {
  loading: 'Opening the city',
  noSnapshotTitle: 'No city here yet',
  noSnapshotBody: 'Analyse a public GitHub repository from the project folder, then reload:',
  noSnapshotCommand: 'pnpm analyze https://github.com/colinhacks/zod',
  invalidSnapshot: 'The snapshot was made by another version. Run the analysis again, then reload.',
  noWebGl: 'This browser cannot draw the 3D city. Search and file details still work.',
  search: 'Find a file',
  noResults: 'No file matches',
  close: 'Close details',
  resetView: 'See the whole city',
  files: (count: number) => plural(count, 'code file'),
  lines: (count: number) => plural(count, 'line'),
  coverage: (known: number, total: number) =>
    `${number.format(known)} of ${number.format(total)} internal dependencies located`,
  trees: (count: number) => `${plural(count, 'tree')}: files that are not code`,
  oversizedFiles: (count: number) => `${plural(count, 'code file')} too large to analyse`,
  lens: 'Colour by',
  lenses: {
    language: 'Language',
    complexity: 'Complexity',
    coupling: 'Connections',
    cycles: 'Cycles',
  },
  lensHints: {
    language: 'Colour marks the languages Structyra parses.',
    complexity: 'Functions plus decision points in each file.',
    coupling: 'Repository files each file uses or is used by.',
    cycles:
      'Files that depend on each other in a circle. Type-only and ambiguous imports are left out.',
  },
  notParsed: 'Not parsed yet',
  inCycle: 'In a cycle',
  notInCycle: 'Not in a cycle',
  noCycles: 'No cycles found',
  cycleGroup: (count: number) => plural(count, 'file'),
  shortestCycle: 'Shortest cycle',
  cycleExplanation: (count: number) =>
    `One of ${number.format(count)} files that all depend on each other. Starting here, each file uses the next:`,
  encoding: [
    'Height follows lines of code, on a square root scale. Width follows declared symbols, up to a limit.',
    `Houses have up to ${number.format(HOUSE_MAX_LINES)} lines of code, blocks up to ${number.format(BLOCK_MAX_LINES)}, and towers more.`,
    'The more files use a file, the more of its windows are lit.',
    'Each tree is a file that is not code, such as documentation, images or settings.',
    'Streets separate folders. They are wider near the repository root.',
    'Hills and sky are only scenery.',
  ],
  encodingTitle: 'How to read the city',
  linesOfCode: 'Lines of code',
  complexity: 'Complexity',
  usedBy: 'Used by',
  uses: 'Uses',
  symbols: 'Symbols',
  nothing: 'Nothing',
  showMore: (count: number) => `Show more (${number.format(count)} left)`,
  openSource: 'Open on GitHub',
  repositoryRoot: 'repository root',
  parseErrors: 'The parser had to skip part of this file, so some details may be missing.',
  notCode: 'This file is not code, so it was not analysed.',
  languageNotParsed: (language: string) =>
    `Structyra does not parse ${language} yet. Only its lines are counted.`,
  status: {
    verified: 'Verified',
    inferred: 'Inferred',
    ambiguous: 'Ambiguous',
    unresolved: 'Not found',
    external: 'External',
  },
  atLine: (line: number) => `line ${number.format(line)}`,
  number: (value: number) => number.format(value),
};
