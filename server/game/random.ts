import { randomInt } from 'node:crypto';

/** Fisher–Yates com gerador criptográfico: sorteio imprevisível no servidor. */
export function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick<T>(items: readonly T[]): T {
  if (items.length === 0) throw new Error('pick() em lista vazia');
  return items[randomInt(items.length)];
}
