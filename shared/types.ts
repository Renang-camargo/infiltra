import type { GameMode } from './rules.js';

export type Phase = 'lobby' | 'reveal' | 'playing' | 'voting' | 'elimination' | 'ended';
export type { GameMode };

export interface Profile {
  name: string;
  avatar: number;
}

export interface RoomSettings {
  maxPlayers: number;
  impostors: number;
  themes: string[];
  impostorHint: boolean;
  /** local: todos juntos conversando; online: turnos de palavras escritas */
  mode: GameMode;
}

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: number;
  color: string;
  isHost: boolean;
  connected: boolean;
  /** participa da partida atual */
  inGame: boolean;
  eliminated: boolean;
  /** confirmou que viu o próprio papel (fase de revelação) */
  ready: boolean;
}

export interface VotingView {
  round: number;
  isRunoff: boolean;
  candidates: string[];
  votesCast: number;
  votersTotal: number;
  myVote: string | null;
  canVote: boolean;
  /** horário (relógio do servidor) em que a votação encerra sozinha */
  endsAt: number;
  durationMs: number;
}

export interface EliminationView {
  playerId: string;
  name: string;
  avatar: number;
  color: string;
  wasImpostor: boolean;
  votes: number;
  byLot: boolean;
}

export type EliminationReason = 'vote' | 'timeout';

export interface MatchStats {
  durationSec: number;
  votingRounds: number;
  totalVotes: number;
  eliminations: { playerId: string; name: string; avatar: number; color: string; wasImpostor: boolean; reason: EliminationReason }[];
  wordsSent: number;
}

export interface ResultView {
  winner: 'crew' | 'impostors';
  /** como a partida terminou (texto curto para a tela de resultado) */
  reason: string;
  impostors: { id: string; name: string; avatar: number; color: string }[];
  word: string;
  hint: string | null;
  themeName: string;
  stats: MatchStats;
}

/** Informação individual: só é enviada ao próprio jogador. */
export interface PrivateInfo {
  role: 'crew' | 'impostor';
  word?: string;
  themeName?: string;
  hint?: string | null;
}

/** Turno do modo online (público: não contém palavra secreta nem dica). */
export interface TurnView {
  round: number;
  order: string[];
  currentId: string;
  endsAt: number;
  durationMs: number;
}

export interface SentWord {
  playerId: string;
  word: string;
  round: number;
}

export interface ChatMessage {
  id: number;
  playerId: string;
  text: string;
  at: number;
  /** true quando a mensagem é apenas uma reação (emoji) */
  reaction?: boolean;
}

export interface ReactionEvent {
  id: number;
  playerId: string;
  emoji: string;
  at: number;
}

export interface RoomView {
  code: string;
  you: string;
  hostId: string;
  phase: Phase;
  matchNumber: number;
  settings: RoomSettings;
  players: PublicPlayer[];
  voteRequests: number;
  voteThreshold: number;
  iRequestedVote: boolean;
  voting: VotingView | null;
  elimination: EliminationView | null;
  result: ResultView | null;
  private: PrivateInfo | null;
  notice: string | null;
  /** relógio do servidor no momento do envio (sincroniza os temporizadores) */
  serverNow: number;
  /** progresso rumo à vitória dos impostores */
  eliminationsCount: number;
  eliminationTarget: number;
  /** modo online */
  turn: TurnView | null;
  words: SentWord[];
  chat: ChatMessage[] | null;
}

export interface RoomPreview {
  code: string;
  mode: GameMode;
  players: number;
  maxPlayers: number;
  hostName: string;
}

export type Ack<T = object> = ({ ok: true } & T) | { ok: false; error: string };
