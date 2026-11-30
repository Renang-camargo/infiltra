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
  | { kind: 'runoff'; candidates: string[] };

/**
 * Decide o resultado da votação.
 * - Um único mais votado → eliminado.
 * - Empate → nova votação somente entre os empatados.
 * - Se um desempate termina novamente empatado entre os MESMOS candidatos,
 *   a eliminação é decidida por sorteio entre eles (evita laço infinito).
 */
export function decide(
  votes: Map<string, string>,
  candidates: string[],
  isRunoff: boolean,
  lot: (ids: string[]) => string,
): VotingOutcome {
  const { top, topVotes } = tally(votes, candidates);
  if (top.length === 1) return { kind: 'eliminate', playerId: top[0], votes: topVotes, byLot: false };
  if (isRunoff && top.length === candidates.length) {
    return { kind: 'eliminate', playerId: lot(top), votes: topVotes, byLot: true };
  }
  return { kind: 'runoff', candidates: top };
}
