import { language } from './language.js';
import { en } from './messages/en.js';
import { ptBR } from './messages/pt-br.js';

export type { LegendIcon } from './messages/en.js';

/** Every string shown to people, in the language they use. */
export const messages = language === 'pt-BR' ? ptBR : en;
