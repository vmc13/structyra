/** Languages shown as buildings, by file extension. Anything else is not code. */
const LANGUAGES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries({
    TypeScript: 'ts tsx mts cts',
    JavaScript: 'js jsx mjs cjs',
    Python: 'py pyi',
    HTML: 'html htm',
    CSS: 'css scss sass less',
    Vue: 'vue',
    Svelte: 'svelte',
    Go: 'go',
    Rust: 'rs',
    Java: 'java',
    Kotlin: 'kt kts',
    Swift: 'swift',
    C: 'c h',
    'C++': 'cc cpp cxx hpp hh',
    'C#': 'cs',
    Ruby: 'rb',
    PHP: 'php',
    Dart: 'dart',
    Scala: 'scala',
    Shell: 'sh bash zsh ps1',
    SQL: 'sql',
  }).flatMap(([language, extensions]) => extensions.split(' ').map((ext) => [ext, language])),
);

export function extensionOf(path: string): string {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot <= 0 ? '' : name.slice(dot + 1).toLowerCase();
}

export function languageOf(path: string): string | undefined {
  return LANGUAGES[extensionOf(path)];
}
