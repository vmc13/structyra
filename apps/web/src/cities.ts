/** Repositories analysed in advance. Each has a snapshot in `public/cities`. */
export const CITIES = [
  { id: 'flask', repository: 'pallets/flask', language: 'Python' },
  { id: 'httpx', repository: 'encode/httpx', language: 'Python' },
  { id: 'zod', repository: 'colinhacks/zod', language: 'TypeScript' },
] as const;

export const snapshotOf = (id: string): string => `/cities/${id}.json`;
