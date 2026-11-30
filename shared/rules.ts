/** Regras numéricas compartilhadas entre cliente (exibição) e servidor (autoridade). */
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 12;
export const MIN_IMPOSTORS = 1;
export const MAX_IMPOSTORS = 3;
export const AVATAR_COUNT = 24;
export const NAME_MAX = 16;
export const PLAYER_COLORS = [
  '#a78bfa', '#f472b6', '#38bdf8', '#facc15', '#34d399', '#fb923c',
  '#f87171', '#818cf8', '#2dd4bf', '#e879f9', '#a3e635', '#fda4af',
];

/**
 * Pedidos necessários para abrir a votação: MAIS de 70% dos jogadores ativos.
 * floor(70% de n) + 1 → 5→4, 8→6, 10→8, 12→9. Aritmética inteira evita erro de ponto flutuante.
 */
export function voteThreshold(activePlayers: number): number {
  if (activePlayers <= 0) return 1;
  return Math.min(activePlayers, Math.floor((activePlayers * 7) / 10) + 1);
}

/** Impostores precisam ser minoria no início, senão venceriam imediatamente. */
export function maxImpostorsFor(players: number): number {
  return Math.max(MIN_IMPOSTORS, Math.min(MAX_IMPOSTORS, Math.ceil(players / 2) - 1));
}
