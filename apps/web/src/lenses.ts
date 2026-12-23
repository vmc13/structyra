import { BLOCK_MAX_LINES, HOUSE_MAX_LINES } from '@structyra/city-engine';
import type { FileAnalysis } from '@structyra/core';
import { messages } from './messages.js';
import type { World } from './world.js';

export type LensId = 'language' | 'lines' | 'complexity' | 'coupling' | 'cycles';

export interface LegendEntry {
  readonly label: string;
  readonly color: string;
}

export interface Lens {
  readonly id: LensId;
  readonly legend: readonly LegendEntry[];
  readonly colorOf: (file: FileAnalysis, world: World) => string;
}

const NEUTRAL = '#5d6b6c';
/** Files that are not code look the same in every lens. */
export const TREE_COLOR = '#4f8a72';

// These three were validated for colour vision deficiency against the ground colour.
const LANGUAGES: Readonly<Record<string, string>> = {
  TypeScript: '#4f8fe0',
  JavaScript: '#c9803a',
  Python: '#2fa58c',
};

/** One hue from dark to light: more is brighter. */
const RAMP = ['#33597a', '#4f7ea3', '#7ba6c6', '#abcbe0', '#e4f0f7'] as const;

type Limits = readonly [number, number, number, number];

function rampColor(value: number, limits: Limits): string {
  const step = limits.findIndex((limit) => value <= limit);
  return RAMP[step === -1 ? 4 : (step as 0 | 1 | 2 | 3)];
}

function rampLegend(limits: Limits): LegendEntry[] {
  return RAMP.map((color, step) => {
    const from = step === 0 ? 0 : (limits[step - 1] ?? 0) + 1;
    const to = limits[step];
    const start = messages.number(from);
    return {
      color,
      label: to === undefined ? `${start} or more` : `${start} to ${messages.number(to)}`,
    };
  });
}

const IN_CYCLE = '#ee7f63';
const NOT_IN_CYCLE = '#33597a';

const LINES: Limits = [HOUSE_MAX_LINES, 150, BLOCK_MAX_LINES, 1000];
const COMPLEXITY: Limits = [10, 25, 60, 150];
const COUPLING: Limits = [2, 5, 12, 30];
const notParsed: LegendEntry = { label: messages.notParsed, color: NEUTRAL };

export const LENSES: Readonly<Record<LensId, Lens>> = {
  language: {
    id: 'language',
    legend: [...Object.entries(LANGUAGES).map(([label, color]) => ({ label, color })), notParsed],
    colorOf: (file) => (file.syntax && LANGUAGES[file.language]) ?? NEUTRAL,
  },
  lines: {
    id: 'lines',
    legend: rampLegend(LINES),
    colorOf: (file) => rampColor(file.codeLines, LINES),
  },
  complexity: {
    id: 'complexity',
    legend: [...rampLegend(COMPLEXITY), notParsed],
    colorOf: (file) => (file.syntax ? rampColor(file.syntax.complexity, COMPLEXITY) : NEUTRAL),
  },
  coupling: {
    id: 'coupling',
    legend: [...rampLegend(COUPLING), notParsed],
    colorOf: (file, { dependencies }) =>
      file.syntax
        ? rampColor(dependencies.fanIn(file.path) + dependencies.fanOut(file.path), COUPLING)
        : NEUTRAL,
  },
  cycles: {
    id: 'cycles',
    legend: [
      { label: messages.inCycle, color: IN_CYCLE },
      { label: messages.notInCycle, color: NOT_IN_CYCLE },
      notParsed,
    ],
    colorOf: (file, { cycles }) => {
      if (cycles.groupOf(file.path) !== undefined) return IN_CYCLE;
      return file.syntax ? NOT_IN_CYCLE : NEUTRAL;
    },
  },
};
