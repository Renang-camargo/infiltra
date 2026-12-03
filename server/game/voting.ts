export interface TallyResult {
  counts: Map<string, number>;
  top: string[];
  topVotes: number;
}

/** Conta votos (voter → alvo) considerando apenas candidatos válidos. */
export function tally(votes: Map<string, string>, candidates: string[]): TallyResult {
  const counts = new Map<string, number>(candidates.map((c) => [c, 0]));
  for (const target of votes.values()) {
    if (counts.has(target)) counts.set(target, (counts.get(target) ?? 0) + 1);
  }
  let topVotes = 0;
  for (const n of counts.values()) topVotes = Math.max(topVotes, n);
  const top = candidates.filter((c) => counts.get(c) === topVotes);
  return { counts, top, topVotes };
}

export type VotingOutcome =
  | { kind: 'eliminate'; playerId: string; votes: number; byLot: boolean }
  | { kind: 'runoff'; candidates: string[] }
  | { kind: 'cancel' };

/**
 * Decide o resultado da votação (por todos terem votado OU por tempo esgotado).
 * - Nenhum voto registrado (só acontece por tempo) → votação cancelada, sem eliminação.
 * - Um único mais votado → eliminado (conta apenas os votos válidos registrados).
 * - Empate na votação normal → desempate (+30 s) somente entre os empatados.
 * - Empate no desempate → sorteio no servidor entre os empatados (nunca trava).
 */
export function decide(
  votes: Map<string, string>,
  candidates: string[],
  isRunoff: boolean,
  lot: (ids: string[]) => string,
): VotingOutcome {
  const { top, topVotes } = tally(votes, candidates);
  if (topVotes === 0) {
    // No desempate ninguém votou: sorteio entre os empatados para não travar.
    return isRunoff ? { kind: 'eliminate', playerId: lot(candidates), votes: 0, byLot: true } : { kind: 'cancel' };
  }
  if (top.length === 1) return { kind: 'eliminate', playerId: top[0], votes: topVotes, byLot: false };
  if (isRunoff) return { kind: 'eliminate', playerId: lot(top), votes: topVotes, byLot: true };
  return { kind: 'runoff', candidates: top };
}
