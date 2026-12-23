import { expect, it } from 'vitest';
import { pickLanguage } from './language.js';
import { en } from './messages/en.js';
import { ptBR } from './messages/pt-br.js';

it('uses the saved language, then the browser, then English', () => {
  expect(pickLanguage('en', ['pt-BR'])).toBe('en');
  expect(pickLanguage(null, ['fr', 'pt-PT', 'en'])).toBe('pt-BR');
  expect(pickLanguage(null, ['en-US', 'pt-BR'])).toBe('en');
  expect(pickLanguage('nonsense', ['ja'])).toBe('en');
});

it('explains the same things in both languages', () => {
  for (const mode of ['city', 'map'] as const) {
    const icons = (messages: typeof en) => messages.legend[mode].map(({ icon }) => icon);
    expect(icons(ptBR)).toEqual(icons(en));
  }
});

it('formats numbers and plurals for each language', () => {
  expect(en.lines(1434)).toBe('1,434 lines');
  expect(ptBR.lines(1434)).toBe('1.434 linhas');
  expect(ptBR.files(1)).toBe('1 arquivo de código');
});
