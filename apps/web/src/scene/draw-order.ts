/**
 * Front to back, so that the graphics card skips ground that something already covers. Buildings and
 * trees come first with the default order, zero.
 */
export const DRAW_ORDER = { roadMarkings: 1, roads: 2, plates: 3, terrain: 4, sky: 5 } as const;
