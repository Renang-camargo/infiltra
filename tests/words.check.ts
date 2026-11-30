/**
 * Controle de qualidade automático do banco de palavras (seção 7.6).
 * Falha se: tema com < 50 palavras, total < 500, palavra duplicada,
 * dica vazia, dica que contém a palavra (ou parte relevante dela) ou dica repetida.
 */
import { WORD_BANK } from '../server/words/index.js';
import { THEMES } from '../shared/themes.js';

const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').trim();

const errors: string[] = [];
const warnings: string[] = [];
let total = 0;
const seenWords = new Map<string, string>();
const seenHints = new Map<string, string[]>();
const STOP = new Set(['de', 'do', 'da', 'dos', 'das', 'o', 'a', 'os', 'as', 'e', 'no', 'na', 'com', 'para', 'the', 'of']);

for (const t of THEMES) {
  const list = WORD_BANK[t.id];
  if (!list) { errors.push(`Tema sem palavras: ${t.id}`); continue; }
  if (list.length < 50) errors.push(`${t.name}: apenas ${list.length} palavras (mínimo 50)`);
  total += list.length;
  for (const [word, hint] of list) {
    const w = norm(word);
    const h = norm(hint);
    if (!hint.trim()) errors.push(`${word}: dica vazia`);
    if (seenWords.has(w)) errors.push(`Palavra duplicada: ${word} (${t.id} e ${seenWords.get(w)})`);
    seenWords.set(w, t.id);
    // A dica não pode conter partes significativas da palavra (e vice-versa).
    const wordTokens = w.split(/\s+/).filter((x) => x.length >= 4 && !STOP.has(x));
    const hintTokens = h.split(/\s+/).filter((x) => x.length >= 4 && !STOP.has(x));
    for (const wt of wordTokens) for (const ht of hintTokens) {
      const stemW = wt.slice(0, 5);
      const stemH = ht.slice(0, 5);
      if (wt.includes(ht) || ht.includes(wt) || (stemW.length >= 5 && stemW === stemH)) {
        errors.push(`${word} → ${hint}: a dica contém parte da palavra`);
      }
    }
    if (h.split(/\s+/).length > 3) warnings.push(`${word} → ${hint}: dica longa`);
    seenHints.set(h, [...(seenHints.get(h) ?? []), word]);
  }
}

for (const [hint, words] of seenHints) {
  if (words.length > 1) errors.push(`Dica repetida "${hint}": ${words.join(', ')}`);
}
if (total < 500) errors.push(`Total de ${total} palavras (mínimo 500)`);

console.log(`Banco de palavras: ${THEMES.length} temas, ${total} combinações palavra/dica.`);
for (const t of THEMES) console.log(`  ${t.icon}  ${t.name.padEnd(16)} ${WORD_BANK[t.id]?.length ?? 0}`);
warnings.forEach((w) => console.warn('  aviso:', w));
if (errors.length) {
  errors.forEach((e) => console.error('  ERRO:', e));
  process.exit(1);
}
console.log('✔ Controle de qualidade aprovado.');
