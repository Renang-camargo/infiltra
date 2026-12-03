/** Regras numéricas compartilhadas entre cliente (exibição) e servidor (autoridade). */
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 16;
export const MIN_IMPOSTORS = 1;
export const MAX_IMPOSTORS = 3;
export const AVATAR_COUNT = 24;
export const NAME_MAX = 16;
/** Uma cor exclusiva por jogador (16 vagas). */
export const PLAYER_COLORS = [
  '#a78bfa', '#f472b6', '#38bdf8', '#facc15', '#34d399', '#fb923c',
  '#f87171', '#818cf8', '#2dd4bf', '#e879f9', '#a3e635', '#fda4af',
  '#fbbf24', '#60a5fa', '#c084fc', '#4ade80',
];

export type GameMode = 'local' | 'online';
export const GAME_MODES: readonly GameMode[] = ['local', 'online'];

/** Tempos padrão (o servidor é a autoridade; o cliente só exibe). */
export const TURN_SECONDS = 30;
export const VOTE_SECONDS = 120;
export const RUNOFF_SECONDS = 30;

/** Palavras do modo online e mensagens do chat de votação. */
export const TURN_WORD_MAX = 24;
export const CHAT_MAX = 200;

/** Reações rápidas permitidas (lista fechada: impede texto disfarçado). */
export const REACTIONS = ['😂', '🤔', '👀', '🤡', '😈', '😭', '🔥', '👍', '👎', '💀', '🤨', '🫡'] as const;
export type Reaction = (typeof REACTIONS)[number];

/**
 * Pedidos necessários para abrir a votação: MAIS de 70% dos jogadores ativos.
 * floor(70% de n) + 1 → 5→4, 8→6, 10→8, 12→9, 16→12. Aritmética inteira evita erro de ponto flutuante.
 */
export function voteThreshold(activePlayers: number): number {
  if (activePlayers <= 0) return 1;
  return Math.min(activePlayers, Math.floor((activePlayers * 7) / 10) + 1);
}

/** Impostores precisam ser minoria no início, senão venceriam imediatamente. */
export function maxImpostorsFor(players: number): number {
  return Math.max(MIN_IMPOSTORS, Math.min(MAX_IMPOSTORS, Math.ceil(players / 2) - 1));
}

/**
 * Meta de eliminações para a vitória dos impostores, fixada pela quantidade
 * INICIAL de impostores: 1 → 3, 2 → 4, 3 → 5.
 */
export function eliminationTarget(initialImpostors: number): number {
  return initialImpostors + 2;
}
