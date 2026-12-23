export type Language = 'en' | 'pt-BR';

const STORAGE_KEY = 'structyra.language';

/** A saved choice wins. Otherwise the first supported language of the browser is used. */
export function pickLanguage(saved: string | null, preferred: readonly string[]): Language {
  for (const candidate of saved === null ? preferred : [saved, ...preferred]) {
    if (/^pt\b/i.test(candidate)) return 'pt-BR';
    if (/^en\b/i.test(candidate)) return 'en';
  }
  return 'en';
}

export const language = pickLanguage(localStorage.getItem(STORAGE_KEY), navigator.languages);

// ponytail: reloads the page, because texts are read once, also outside React. The address keeps
// the selected file, the lens and the open code; only the camera and unsent text are lost.
export function changeLanguage(next: Language): void {
  localStorage.setItem(STORAGE_KEY, next);
  location.reload();
}
