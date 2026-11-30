export type Phase = 'lobby' | 'reveal' | 'playing' | 'voting' | 'elimination' | 'ended';

export interface Profile {
  name: string;
  avatar: number;
}

export interface RoomSettings {
  maxPlayers: number;
  impostors: number;
  themes: string[];
  impostorHint: boolean;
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

export interface MatchStats {
  durationSec: number;
  votingRounds: number;
  totalVotes: number;
  eliminations: { playerId: string; name: string; avatar: number; color: string; wasImpostor: boolean }[];
}

export interface ResultView {
  winner: 'crew' | 'impostors';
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
}

export type Ack<T = object> = ({ ok: true } & T) | { ok: false; error: string };
