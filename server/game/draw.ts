import { wordsForThemes, type DrawnWord } from '../words/index.js';
import { pick, shuffle } from './random.js';

/**
 * Sorteia uma palavra dos temas escolhidos evitando as já usadas na sala.
 * Quando todas as palavras dos temas já saíram, o histórico desses temas é reiniciado.
 */
export function drawWord(themeIds: string[], usedKeys: Set<string>): DrawnWord {
  const pool = wordsForThemes(themeIds);
  if (pool.length === 0) throw new Error('Nenhuma palavra disponível para os temas escolhidos');
  let available = pool.filter((w) => !usedKeys.has(w.key));
  if (available.length === 0) {
    for (const w of pool) usedKeys.delete(w.key);
    available = pool;
  }
  const chosen = pick(available);
  usedKeys.add(chosen.key);
  return chosen;
}

/** Sorteia `count` impostores distintos entre os participantes. */
export function drawImpostors(playerIds: string[], count: number): Set<string> {
  if (count >= playerIds.length) throw new Error('Impostores demais para a quantidade de jogadores');
  return new Set(shuffle(playerIds).slice(0, count));
}
