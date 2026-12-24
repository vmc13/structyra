import type { ErrorCode } from '@structyra/contracts';
import type { ProblemCode } from '../browser-analysis/index.js';
import {
  BLOCK_MAX_LINES,
  DEPENDENCIES_PER_CAR,
  HOUSE_MAX_LINES,
  MAX_CARS,
  MAX_PEOPLE,
  SYMBOLS_PER_PERSON,
} from '@structyra/city-engine';

const number = new Intl.NumberFormat('en');
const plural = (count: number, one: string, many = `${one}s`): string =>
  `${number.format(count)} ${count === 1 ? one : many}`;

const errors: Readonly<Record<ErrorCode | ProblemCode | 'unreachable', string>> = {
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
  'too-large-for-browser':
    'This repository is too large to analyse in the browser. The limit is 3,000 code files or 40 MB of code.',
  'github-limit':
    'GitHub limits how much each connection can read in an hour, and yours reached it. Wait a while, or open one of the ready cities.',
  'github-unreachable': 'GitHub did not answer as expected. Check your connection and try again.',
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

export type LegendIcon =
  | 'building'
  | 'windows'
  | 'neon'
  | 'tree'
  | 'street'
  | 'car'
  | 'person'
  | 'lines'
  | 'scenery'
  | 'square'
  | 'circle';

export interface LegendItem {
  readonly icon: LegendIcon;
  readonly name: string;
  readonly meaning: string;
}

const LINES: LegendItem = {
  icon: 'lines',
  name: 'Lines',
  meaning:
    'Dependencies of the selected file: green to what it uses, white from what uses it. A dashed line is less certain.',
};
const ROOT = 'repository root';
const NOT_CODE = 'A file that is not code, such as documentation, images or settings.';

const LEGEND: Readonly<Record<'city' | 'map', readonly LegendItem[]>> = {
  city: [
    {
      icon: 'building',
      name: 'Building',
      meaning: `A code file. Taller means more lines of code, and wider means more functions and classes. Houses have up to ${number.format(HOUSE_MAX_LINES)} lines, blocks up to ${number.format(BLOCK_MAX_LINES)}, and towers more.`,
    },
    {
      icon: 'windows',
      name: 'Lit windows',
      meaning: 'The more files use this file, the more of its windows are lit.',
    },
    {
      icon: 'neon',
      name: 'Neon and roof',
      meaning:
        'Their colour follows the Colour by panel. The selected building is gold, and unrelated ones go dark.',
    },
    { icon: 'tree', name: 'Tree', meaning: NOT_CODE },
    {
      icon: 'street',
      name: 'Street',
      meaning: 'Separates folders. It is wider near the repository root.',
    },
    {
      icon: 'car',
      name: 'Car',
      meaning: `Up to ${number.format(DEPENDENCIES_PER_CAR)} located dependencies between the files its street goes around and the rest of the repository. A street has ${number.format(MAX_CARS)} cars at most.`,
    },
    {
      icon: 'person',
      name: 'Person',
      meaning: `Up to ${number.format(SYMBOLS_PER_PERSON)} functions and classes in the files directly in that folder. A folder has ${number.format(MAX_PEOPLE)} people at most.`,
    },
    LINES,
    {
      icon: 'scenery',
      name: 'Only scenery',
      meaning:
        'Hills, sky, street lamps, textures, and the colours of cars, clothes and windows have no meaning.',
    },
  ],
  map: [
    {
      icon: 'square',
      name: 'Square',
      meaning:
        'A code file, in the same place as in 3D. Wider means more functions and classes. Its colour follows the Colour by panel.',
    },
    { icon: 'circle', name: 'Circle', meaning: NOT_CODE },
    {
      icon: 'street',
      name: 'Street',
      meaning:
        'Separates folders. It is wider near the repository root, and deeper folders are lighter.',
    },
    LINES,
  ],
};

export const en = {
  tagline: 'Your code is a world. Explore it.',
  importIntroduction:
    'Paste the address of a public GitHub repository to see it as a city. Its code is read, never run.',
  readyCities: 'Or explore a city that is ready:',
  readFiles: (done: number, total: number) =>
    `${number.format(done)} of ${number.format(total)} files`,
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
    `${name}, ${directory === '' ? ROOT : directory}. ${value}`,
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
  range: (from: number, to: number | undefined) =>
    to === undefined
      ? `${number.format(from)} or more`
      : `${number.format(from)} to ${number.format(to)}`,
  notParsed: 'Not parsed yet',
  inCycle: 'In a cycle',
  notInCycle: 'Not in a cycle',
  noCycles: 'No cycles found',
  cycleGroup: (count: number) => plural(count, 'file'),
  shortestCycle: 'Shortest cycle',
  cycleExplanation: (count: number) =>
    `One of ${number.format(count)} files that all depend on each other. Starting here, each file uses the next:`,
  legendTitle: { city: 'What the city shows', map: 'What the map shows' },
  legend: LEGEND,
  game: {
    title: 'Detective',
    play: 'Play detective',
    resume: 'Continue the case',
    leave: 'Pause',
    missionOf: (current: number, total: number) =>
      `Mission ${number.format(current)} of ${number.format(total)}`,
    questions: {
      tallest: 'Find the file with the most lines of code.',
      landmark: 'Find the file that the most other files use.',
      cycle: 'Some files here depend on each other in a circle. Find two files of the same circle.',
    },
    impact: (name: string, count: number) =>
      `If ${name} broke, ${number.format(count)} other files could break with it, because they use it directly or through others. Find all of them.`,
    bridge: (origin: string, destination: string) =>
      `${origin} does not use ${destination} directly, but depends on it through another file. Which file is the bridge between them?`,
    origin: { impact: 'Broken file', bridge: 'Start' },
    destination: 'End',
    foundOf: (found: number, needed: number) =>
      `Found ${number.format(found)} of ${number.format(needed)}`,
    hints: {
      tallest:
        'Height follows lines of code, so look for the tallest building. On the map, colour by lines of code.',
      landmark:
        'The more files use a file, the more of its windows are lit. Compare “Used by” in the details.',
      cycle: 'In the Colour by panel, choose Cycles.',
      impact:
        'Select the broken file and follow the white lines. Then do the same from each file you find.',
      bridge:
        'Select the start and see where the green lines go. Then select the end and see where the white lines come from. The bridge is the building in both.',
    },
    hintFolder: (directory: string) => `Look in ${directory}.`,
    askHint: 'Give me a hint (costs a star)',
    showAnswer: 'Show the answer (no stars)',
    selectFirst: 'Select a building to answer',
    alreadyFound: 'You already found this one',
    inQuestion: 'This file is part of the question',
    answerWith: (name: string) => `Answer with ${name}`,
    shorter: (name: string, count: number) =>
      `${name} has ${plural(count, 'line')} of code. Another file has more.`,
    lessUsed: (name: string, count: number) =>
      `${name} is used by ${plural(count, 'file')}. Another one is used by more.`,
    noCircle: (name: string) => `${name} is not in any circle.`,
    otherCircle: (name: string) => `${name} is not in the same circle as the first file.`,
    unaffected: (name: string, origin: string) => `${name} does not depend on ${origin}.`,
    doesNotUse: (from: string, name: string) => `${from} does not use ${name}.`,
    solved: 'Solved',
    answerShown: 'Here is the answer',
    solvedTallest: (name: string, count: number) =>
      `${name} has ${plural(count, 'line')} of code. Very long files are often harder to understand and change.`,
    solvedLandmark: (name: string, count: number) =>
      `${plural(count, 'file')} use ${name}, so a change in it can reach a large part of the project.`,
    solvedCycle: (count: number) =>
      `This circle has ${plural(count, 'file')}. It is hard to understand or reuse one without the others.`,
    solvedImpact: (origin: string) =>
      `Before changing ${origin}, these are the files to check, as far as the located dependencies show.`,
    solvedBridge: (origin: string, middle: string, destination: string) =>
      `${origin} uses ${middle}, which uses ${destination}. That is why a change in ${destination} can reach ${origin}, even without a direct link.`,
    evidence: (count: number, shown: number) =>
      count > shown
        ? `The proof in the code, ${number.format(shown)} of ${number.format(count)} lines:`
        : 'The proof in the code:',
    uses: (from: string, to: string) => `${from} uses ${to}`,
    nextMission: 'Next mission',
    seeResult: 'See the result',
    guideOf: (name: string) => `You are a city guide of ${name}`,
    guideMeaning: 'You solved every mission and know your way around this code.',
    caseClosed: 'Case closed',
    closedMeaning: 'Solve every mission without seeing the answer to become a city guide.',
    stars: (count: number, total: number) =>
      `${number.format(count)} of ${number.format(total)} stars`,
    playAgain: 'Play again',
    fog: 'Fog: folders light up when you select a file in them',
  },
  movingTraffic: 'Moving cars and people',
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
  /** The search inside the code comes with its own English texts, which these replace. */
  codeSearch: {} as Readonly<Record<string, string>>,
  repositoryRoot: ROOT,
  parseErrors: 'The parser had to skip part of this file, so some details may be missing.',
  showDetails: 'Details',
  hideDetails: 'Hide details',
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

export type Messages = typeof en;
