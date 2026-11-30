import type { WordPair } from './types.js';
import { futebol } from './futebol.js';
import { objetos } from './objetos.js';
import { alimentos } from './alimentos.js';
import { clash } from './clash.js';
import { animais } from './animais.js';
import { profissoes } from './profissoes.js';
import { filmes } from './filmes.js';
import { tecnologia } from './tecnologia.js';
import { lugares } from './lugares.js';
import { transportes } from './transportes.js';

export type { WordPair };

/** Banco de palavras: existe SOMENTE no servidor. */
export const WORD_BANK: Record<string, WordPair[]> = {
  futebol,
  objetos,
  alimentos,
  clash,
  animais,
  profissoes,
  filmes,
  tecnologia,
  lugares,
  transportes,
};

export interface DrawnWord {
  themeId: string;
  word: string;
  hint: string;
  key: string;
}

export function wordsForThemes(themeIds: string[]): DrawnWord[] {
  return themeIds.flatMap((themeId) =>
    (WORD_BANK[themeId] ?? []).map(([word, hint]) => ({ themeId, word, hint, key: `${themeId}:${word}` })),
  );
}
