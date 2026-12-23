import type { ErrorCode } from '@structyra/contracts';
import {
  BLOCK_MAX_LINES,
  DEPENDENCIES_PER_CAR,
  HOUSE_MAX_LINES,
  MAX_CARS,
  MAX_PEOPLE,
  SYMBOLS_PER_PERSON,
} from '@structyra/city-engine';

/** Every string shown to people, in one place so it can be translated later. */
const number = new Intl.NumberFormat('en');
const plural = (count: number, one: string, many = `${one}s`): string =>
  `${number.format(count)} ${count === 1 ? one : many}`;

const errors: Readonly<Record<ErrorCode | 'unreachable', string>> = {
  'invalid-url':
    'This is not the address of a GitHub repository. It should look like https://github.com/owner/name.',
  'invalid-request': 'Something is missing in this request. Check the address and try again.',
  'invalid-ref': 'This is not a valid name for a branch, tag or commit.',
  'repository-not-found':
    'GitHub has no public repository at this address. Check the spelling. Private repositories are not supported.',
  'repository-moved': 'This repository has moved. Use its new address on GitHub.',
  'ref-not-found': 'This repository has no such branch, tag or commit.',
  'too-large': 'This repository is too large. The limit is 500 MB for one commit.',
  'too-many-files':
    'This repository has too many files. The limit is 100,000 files, with up to 20,000 of code.',
  timeout: 'This took longer than allowed, so it was stopped. A smaller repository should work.',
  cancelled: 'The analysis was interrupted. Try again.',
  'git-failed': 'GitHub did not answer as expected. Wait a moment and try again.',
  'analysis-failed': 'The analysis stopped because of an unexpected problem with this repository.',
  'not-found': 'There is no analysis at this address.',
  'not-ready': 'This city is not ready yet. Try again in a moment.',
  'rate-limited': 'Too many requests in a short time. Wait a minute and try again.',
  internal: 'Something went wrong on our side. Try again.',
  unreachable: 'Structyra did not answer. Check that it is running, then try again.',
};

const LINES_RULE =
  'Lines join the selected file to others: green to what it uses, white from what uses it. A dashed line is less certain.';

export const messages = {
  tagline: 'Your code is a world. Explore it.',
  importIntroduction:
    'Paste the address of a public GitHub repository to see it as a city. Its code is read, never run.',
  repositoryAddress: 'Repository address',
  examples: 'Or try',
  repositoryRef: 'Branch, tag or commit (optional)',
  defaultBranch: 'Default branch',
  buildCity: 'Build the city',
  lookingUp: 'Looking for the repository',
  openAnother: 'Open another repository',
  tryAgain: 'Try again',
  copyLink: 'Copy link',
  linkCopied: 'Link copied',
  linkNotCopied: 'Copy it from the address bar',
  steps: {
    queued: 'Waiting for a free place',
    fetching: 'Downloading the code',
    analysing: 'Reading the files and their dependencies',
    ready: 'Building the city',
  },
  errors,
  loading: 'Opening the city',
  noSnapshotTitle: 'No city here yet',
  noSnapshotBody: 'Analyse a public GitHub repository from the project folder, then reload:',
  noSnapshotCommand: 'pnpm analyze https://github.com/colinhacks/zod',
  invalidSnapshot: 'The snapshot was made by another version. Run the analysis again, then reload.',
  noWebGl: 'This browser cannot draw the 3D city, so you see the map.',
  switchTo: { city: 'See in 3D', map: 'See as a map' },
  map: 'Map of the city',
  mapKeys:
    'Arrow keys move to the next file in that direction. Plus and minus zoom, and zero shows the whole city. Search finds any file by name.',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  selectedOnMap: (name: string, directory: string, value: string) =>
    `${name}, ${directory === '' ? 'repository root' : directory}. ${value}`,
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
    lines: 'Lines of code',
    complexity: 'Complexity',
    coupling: 'Connections',
    cycles: 'Cycles',
  },
  lensHints: {
    language: 'Colour marks the languages Structyra parses.',
    lines: 'Blank lines are left out, and so are comments in the languages Structyra parses.',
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
  encoding: {
    city: [
      'Height follows lines of code, on a square root scale. Width follows declared symbols, up to a limit.',
      `Houses have up to ${number.format(HOUSE_MAX_LINES)} lines of code, blocks up to ${number.format(BLOCK_MAX_LINES)}, and towers more.`,
      'The more files use a file, the more of its windows are lit.',
      'Each tree is a file that is not code, such as documentation, images or settings.',
      'Streets separate folders. They are wider near the repository root.',
      LINES_RULE,
      `Each car stands for up to ${number.format(DEPENDENCIES_PER_CAR)} located dependencies between the files its street goes around and the rest of the repository, up to ${number.format(MAX_CARS)} cars.`,
      `Each person stands for up to ${number.format(SYMBOLS_PER_PERSON)} functions and classes in the files directly in that folder, up to ${number.format(MAX_PEOPLE)} people.`,
      'Neon and roofs have the colour of the lens. Street lamps, textures, and the colours of cars, clothes and windows have no meaning.',
      'Hills and sky are only scenery.',
    ],
    map: [
      'Each square is a code file. It is wider when the file declares more symbols, up to a limit.',
      'Each circle is a file that is not code, such as documentation, images or settings.',
      'Streets separate folders. They are wider near the repository root, and deeper folders are lighter.',
      'Every file is in the same place as in 3D. Colour by lines of code to compare heights.',
      LINES_RULE,
    ],
  },
  movingTraffic: 'Moving cars and people',
  encodingTitle: { city: 'How to read the city', map: 'How to read the map' },
  linesOfCode: 'Lines of code',
  complexity: 'Complexity',
  usedBy: 'Used by',
  uses: 'Uses',
  symbols: 'Symbols',
  nothing: 'Nothing',
  showMore: (count: number) => `Show more (${number.format(count)} left)`,
  openSource: 'Open on GitHub',
  readSource: 'Read the code',
  sourceOf: (name: string) => `Code of ${name}`,
  closeSource: 'Close the code',
  loadingSource: 'Loading the code from GitHub',
  markedLines:
    'Marked lines use other modules. A dashed mark is less certain. Point at a line for details.',
  sourceProblems: {
    missing: 'GitHub no longer has this file at the analysed commit.',
    unreachable: 'GitHub did not answer. Check your connection and try again.',
  },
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
