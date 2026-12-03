import { TURN_WORD_MAX } from '../../shared/rules.js';

/** Normaliza para comparação: sem acentos, minúsculas, sem espaços extras. */
export function normalizeWord(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

const VOWELS = /[aeiouy]/;

/**
 * Valida a palavra enviada no turno do modo online.
 * Aceita palavras simples (inclusive compostas com hífen, ex.: "arco-íris").
 * Recusa frases, números, sequências aleatórias, repetições e a própria palavra secreta.
 *
 * `secret` só é informado para jogadores comuns. O impostor nunca recebe recusa
 * por "palavra secreta", pois isso revelaria a palavra para ele.
 */
export function checkTurnWord(raw: unknown, opts: { secret?: string; used: Iterable<string> }): { word: string } | { error: string } {
  if (typeof raw !== 'string') return { error: 'Palavra inválida.' };
  const word = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!word) return { error: 'Escreva uma palavra.' };
  if (word.length > TURN_WORD_MAX) return { error: `Use no máximo ${TURN_WORD_MAX} letras.` };
  if (/\s/.test(word)) return { error: 'Envie apenas UMA palavra, sem espaços.' };
  if (/\d/.test(word)) return { error: 'Números não são permitidos.' };
  if (!/^\p{L}+(?:-\p{L}+)*$/u.test(word)) return { error: 'Use apenas letras (hífen é permitido).' };

  const n = normalizeWord(word);
  const letters = n.replace(/-/g, '');
  if (letters.length < 2) return { error: 'A palavra precisa ter pelo menos 2 letras.' };
  // Sequências aleatórias: sem vogais, letra repetida 3+ vezes seguidas, ou 5+ consoantes seguidas.
  if (letters.length > 3 && !VOWELS.test(letters)) return { error: 'Isso não parece uma palavra.' };
  if (/(.)\1\1/.test(letters)) return { error: 'Isso não parece uma palavra.' };
  if (/[^aeiouy]{5,}/.test(letters)) return { error: 'Isso não parece uma palavra.' };

  if (opts.secret) {
    const secret = normalizeWord(opts.secret);
    const compact = (s: string) => s.replace(/[^a-z0-9]/g, '');
    const tokens = secret.split(/[\s.-]+/).filter((t) => t.length >= 4);
    if (compact(n) === compact(secret) || tokens.includes(n)) {
      return { error: 'Você não pode escrever a palavra secreta.' };
    }
  }

  for (const prev of opts.used) {
    if (normalizeWord(prev) === n) return { error: 'Essa palavra já foi usada nesta partida.' };
  }
  return { word };
}
