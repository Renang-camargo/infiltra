import { randomBytes } from 'node:crypto';
import { MIN_PLAYERS, PLAYER_COLORS, maxImpostorsFor, voteThreshold } from '../../shared/rules.js';
import { themeName } from '../../shared/themes.js';
import type {
  EliminationView,
  Phase,
  PrivateInfo,
  Profile,
  PublicPlayer,
  ResultView,
  RoomSettings,
  RoomView,
  VotingView,
} from '../../shared/types.js';
import { drawImpostors, drawWord } from '../game/draw.js';
import { pick } from '../game/random.js';
import { checkWinner, type Winner } from '../game/victory.js';
import { decide } from '../game/voting.js';
import type { DrawnWord } from '../words/index.js';
import { DEFAULT_SETTINGS } from '../validation.js';

export const TIMING = {
  /** quanto tempo a tela de eliminação fica visível antes de a partida continuar */
  eliminationMs: Number(process.env.ELIMINATION_MS ?? 7000),
  /** jogador desconectado no lobby é removido após este tempo */
  lobbyGraceMs: Number(process.env.LOBBY_GRACE_MS ?? 45000),
  /** host desconectado perde a liderança após este tempo */
  hostGraceMs: Number(process.env.HOST_GRACE_MS ?? 12000),
};

export interface Player {
  id: string;
  token: string;
  name: string;
  avatar: number;
  color: string;
  socketId: string | null;
  connected: boolean;
  removalTimer?: NodeJS.Timeout;
  hostTimer?: NodeJS.Timeout;
}

interface Voting {
  round: number;
  isRunoff: boolean;
  candidates: string[];
  votes: Map<string, string>;
}

interface PlayerSnapshot {
  id: string;
  name: string;
  avatar: number;
  color: string;
}

interface Game {
  participants: Set<string>;
  word: DrawnWord;
  hintEnabled: boolean;
  impostorIds: Set<string>;
  impostorSnapshot: PlayerSnapshot[];
  eliminated: Set<string>;
  ready: Set<string>;
  voteRequests: Set<string>;
  voting: Voting | null;
  votingRounds: number;
  totalVotes: number;
  eliminations: (PlayerSnapshot & { wasImpostor: boolean })[];
  lastElimination: EliminationView | null;
  startedAt: number;
  result: ResultView | null;
}

export interface RoomHooks {
  changed(room: Room): void;
  kicked(room: Room, player: Player, reason: string): void;
}

const newId = () => randomBytes(8).toString('hex');

export class Room {
  readonly code: string;
  hostId = '';
  phase: Phase = 'lobby';
  settings: RoomSettings = { ...DEFAULT_SETTINGS, themes: [...DEFAULT_SETTINGS.themes] };
  readonly players = new Map<string, Player>();
  game: Game | null = null;
  matchNumber = 0;
  notice: string | null = null;
  lastActivity = Date.now();
  private readonly usedWords = new Set<string>();
  private readonly bannedTokens = new Set<string>();
  private phaseTimer?: NodeJS.Timeout;

  constructor(code: string, private readonly hooks: RoomHooks) {
    this.code = code;
  }

  // ───────────────────────── jogadores ─────────────────────────

  playerByToken(token: string): Player | undefined {
    for (const p of this.players.values()) if (p.token === token) return p;
    return undefined;
  }

  get connectedCount() {
    let n = 0;
    for (const p of this.players.values()) if (p.connected) n++;
    return n;
  }

  /** Adiciona um jogador novo. Retorna o jogador ou uma mensagem de erro. */
  addPlayer(token: string, profile: Profile): Player | string {
    if (this.bannedTokens.has(token)) return 'Você foi removido desta sala pelo host.';
    if (this.phase !== 'lobby' && this.phase !== 'ended') return 'A partida já está em andamento. Aguarde terminar.';
    if (this.players.size >= this.settings.maxPlayers) return 'A sala está lotada.';
    const used = new Set([...this.players.values()].map((p) => p.color));
    const player: Player = {
      id: newId(),
      token,
      name: this.uniqueName(profile.name),
      avatar: profile.avatar,
      color: PLAYER_COLORS.find((c) => !used.has(c)) ?? PLAYER_COLORS[0],
      socketId: null,
      connected: false,
    };
    this.players.set(player.id, player);
    if (!this.hostId) this.hostId = player.id;
    this.touch();
    return player;
  }

  private uniqueName(base: string, exceptId?: string): string {
    const taken = new Set(
      [...this.players.values()].filter((p) => p.id !== exceptId).map((p) => p.name.toLowerCase()),
    );
    if (!taken.has(base.toLowerCase())) return base;
    for (let i = 2; ; i++) {
      const candidate = `${base.slice(0, 13)} ${i}`;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
  }

  updateProfile(playerId: string, profile: Profile) {
    const p = this.players.get(playerId);
    if (!p) return;
    p.name = this.uniqueName(profile.name, playerId);
    p.avatar = profile.avatar;
    this.touch();
  }

  attach(player: Player, socketId: string) {
    player.socketId = socketId;
    player.connected = true;
    clearTimeout(player.removalTimer);
    clearTimeout(player.hostTimer);
    player.removalTimer = player.hostTimer = undefined;
    this.touch();
  }

  /** Queda de conexão: o jogador continua na sala e pode reconectar. */
  detach(playerId: string) {
    const p = this.players.get(playerId);
    if (!p) return;
    p.connected = false;
    p.socketId = null;
    if (this.phase === 'lobby' || this.phase === 'ended') this.scheduleRemoval(p);
    if (p.id === this.hostId) {
      p.hostTimer = setTimeout(() => {
        if (!p.connected && this.players.has(p.id)) {
          this.transferHost();
          this.touch();
        }
      }, TIMING.hostGraceMs);
    }
    this.reevaluate();
    this.touch();
  }

  private scheduleRemoval(p: Player) {
    clearTimeout(p.removalTimer);
    p.removalTimer = setTimeout(() => {
      if (!p.connected && this.players.has(p.id)) this.removePlayer(p.id);
    }, TIMING.lobbyGraceMs);
  }

  /** Saída definitiva (botão sair, remoção pelo host ou tempo esgotado). */
  removePlayer(playerId: string) {
    const p = this.players.get(playerId);
    if (!p) return;
    clearTimeout(p.removalTimer);
    clearTimeout(p.hostTimer);
    this.players.delete(playerId);
    if (this.hostId === playerId) this.transferHost();

    const g = this.game;
    if (g && g.participants.has(playerId) && this.isMatchRunning()) {
      g.participants.delete(playerId);
      g.ready.delete(playerId);
      g.voteRequests.delete(playerId);
      if (g.voting) {
        g.voting.votes.delete(playerId);
        if (g.voting.candidates.includes(playerId)) {
          // Candidato saiu: a votação recomeça entre os jogadores ativos.
          g.voting = null;
          this.openVoting(this.activeIds(), false);
          this.notice = `${p.name} saiu da sala. A votação foi reiniciada.`;
        }
      }
      if (this.phase !== 'elimination') {
        const winner = this.currentWinner();
        if (winner) {
          this.endMatch(winner);
          this.touch();
          return;
        }
      }
      this.reevaluate();
    }
    this.touch();
  }

  kick(byId: string, targetId: string): string | null {
    if (byId !== this.hostId) return 'Apenas o host pode remover jogadores.';
    if (this.phase !== 'lobby' && this.phase !== 'ended') return 'Só é possível remover jogadores fora da partida.';
    if (targetId === byId) return 'Você não pode remover a si mesmo.';
    const target = this.players.get(targetId);
    if (!target) return 'Jogador não encontrado.';
    this.bannedTokens.add(target.token);
    this.hooks.kicked(this, target, 'Você foi removido da sala pelo host.');
    this.removePlayer(targetId);
    return null;
  }

  private transferHost() {
    const list = [...this.players.values()];
    const next = list.find((p) => p.connected) ?? list[0];
    const changed = next && next.id !== this.hostId;
    this.hostId = next?.id ?? '';
    if (changed && next) this.notice = `${next.name} agora é o host da sala.`;
  }

  // ───────────────────────── configurações ─────────────────────────

  updateSettings(byId: string, patch: Partial<RoomSettings>): string | null {
    if (byId !== this.hostId) return 'Apenas o host pode alterar as configurações.';
    if (this.phase !== 'lobby' && this.phase !== 'ended') return 'Não é possível alterar durante a partida.';
    const next = { ...this.settings, ...patch };
    if (next.maxPlayers < this.players.size) {
      return `Já existem ${this.players.size} jogadores na sala.`;
    }
    if (next.impostors >= next.maxPlayers) return 'Impostores devem ser menos que os jogadores.';
    this.settings = next;
    this.touch();
    return null;
  }

  // ───────────────────────── partida ─────────────────────────

  private isMatchRunning() {
    return this.phase === 'reveal' || this.phase === 'playing' || this.phase === 'voting' || this.phase === 'elimination';
  }

  private isActive(id: string) {
    const g = this.game;
    return !!g && g.participants.has(id) && !g.eliminated.has(id) && this.players.has(id);
  }

  private activeIds(): string[] {
    return [...this.players.keys()].filter((id) => this.isActive(id));
  }

  private activeConnectedIds(): string[] {
    return this.activeIds().filter((id) => this.players.get(id)?.connected);
  }

  start(byId: string): string | null {
    if (byId !== this.hostId) return 'Apenas o host pode iniciar a partida.';
    if (this.phase !== 'lobby' && this.phase !== 'ended') return 'A partida já começou.';
    const ids = [...this.players.values()].filter((p) => p.connected).map((p) => p.id);
    if (ids.length < MIN_PLAYERS) return `São necessários pelo menos ${MIN_PLAYERS} jogadores conectados.`;
    if (this.settings.impostors > maxImpostorsFor(ids.length)) {
      return `Com ${ids.length} jogadores, o máximo é ${maxImpostorsFor(ids.length)} impostor(es).`;
    }
    if (this.settings.themes.length === 0) return 'Selecione pelo menos um tema.';

    // Jogadores ainda desconectados no lobby ficam fora desta partida.
    const word = drawWord(this.settings.themes, this.usedWords);
    const impostorIds = drawImpostors(ids, this.settings.impostors);
    this.game = {
      participants: new Set(ids),
      word,
      hintEnabled: this.settings.impostorHint,
      impostorIds,
      impostorSnapshot: [...impostorIds].map((id) => this.snapshot(this.players.get(id)!)),
      eliminated: new Set(),
      ready: new Set(),
      voteRequests: new Set(),
      voting: null,
      votingRounds: 0,
      totalVotes: 0,
      eliminations: [],
      lastElimination: null,
      startedAt: Date.now(),
      result: null,
    };
    this.matchNumber++;
    this.notice = null;
    this.setPhase('reveal');
    return null;
  }

  backToLobby(byId: string): string | null {
    if (byId !== this.hostId) return 'Apenas o host pode fazer isso.';
    if (this.phase !== 'ended') return 'A partida ainda não terminou.';
    this.game = null;
    this.notice = null;
    this.setPhase('lobby');
    return null;
  }

  markReady(playerId: string): string | null {
    const g = this.game;
    if (this.phase !== 'reveal' || !g || !g.participants.has(playerId)) return 'Ação indisponível agora.';
    g.ready.add(playerId);
    this.reevaluate();
    this.touch();
    return null;
  }

  requestVote(playerId: string): string | null {
    const g = this.game;
    if (this.phase !== 'playing' || !g) return 'A votação não pode ser solicitada agora.';
    if (!this.isActive(playerId)) return 'Jogadores eliminados não podem solicitar votação.';
    if (g.voteRequests.has(playerId)) return 'Você já solicitou a votação.';
    g.voteRequests.add(playerId);
    this.reevaluate();
    this.touch();
    return null;
  }

  castVote(voterId: string, targetId: string): string | null {
    const g = this.game;
    const v = g?.voting;
    if (this.phase !== 'voting' || !g || !v) return 'Não há votação aberta.';
    if (!this.isActive(voterId)) return 'Jogadores eliminados não podem votar.';
    if (v.votes.has(voterId)) return 'Você já votou.';
    if (voterId === targetId) return 'Você não pode votar em si mesmo.';
    if (!v.candidates.includes(targetId) || !this.isActive(targetId)) return 'Jogador inválido para votação.';
    v.votes.set(voterId, targetId);
    g.totalVotes++;
    this.reevaluate();
    this.touch();
    return null;
  }

  private openVoting(candidates: string[], isRunoff: boolean) {
    const g = this.game!;
    g.votingRounds++;
    g.voting = { round: g.votingRounds, isRunoff, candidates, votes: new Map() };
    g.voteRequests.clear();
    this.setPhase('voting');
  }

  /** Reavalia transições automáticas após qualquer mudança. */
  private reevaluate() {
    const g = this.game;
    if (!g) return;

    if (this.phase === 'reveal') {
      const pending = [...g.participants].filter((id) => this.players.get(id)?.connected && !g.ready.has(id));
      if (pending.length === 0 && g.ready.size > 0) this.setPhase('playing');
      return;
    }

    if (this.phase === 'playing') {
      const voters = this.activeConnectedIds();
      const requests = [...g.voteRequests].filter((id) => this.isActive(id)).length;
      if (voters.length > 0 && requests >= voteThreshold(voters.length)) {
        this.notice = null;
        this.openVoting(this.activeIds(), false);
      }
      return;
    }

    if (this.phase === 'voting' && g.voting) {
      const v = g.voting;
      const eligible = this.activeIds().filter((id) => this.players.get(id)?.connected || v.votes.has(id));
      const everyoneVoted = eligible.length > 0 && eligible.every((id) => v.votes.has(id));
      if (!everyoneVoted) return;
      const outcome = decide(v.votes, v.candidates, v.isRunoff, (ids) => pick(ids));
      if (outcome.kind === 'runoff') {
        const names = outcome.candidates.map((id) => this.players.get(id)?.name ?? '?').join(', ');
        this.notice = `Empate! Nova votação entre ${names}.`;
        this.openVoting(outcome.candidates, true);
      } else {
        this.eliminate(outcome.playerId, outcome.votes, outcome.byLot);
      }
    }
  }

  private eliminate(playerId: string, votes: number, byLot: boolean) {
    const g = this.game!;
    const p = this.players.get(playerId)!;
    const wasImpostor = g.impostorIds.has(playerId);
    g.eliminated.add(playerId);
    g.voting = null;
    g.voteRequests.clear();
    g.eliminations.push({ ...this.snapshot(p), wasImpostor });
    g.lastElimination = { playerId, name: p.name, avatar: p.avatar, color: p.color, wasImpostor, votes, byLot };
    this.notice = null;
    this.setPhase('elimination');
    clearTimeout(this.phaseTimer);
    this.phaseTimer = setTimeout(() => this.afterElimination(), TIMING.eliminationMs);
  }

  private afterElimination() {
    if (this.phase !== 'elimination' || !this.game) return;
    const winner = this.currentWinner();
    if (winner) this.endMatch(winner);
    else {
      this.setPhase('playing');
      this.reevaluate();
    }
    this.touch();
  }

  private currentWinner(): Winner {
    const g = this.game;
    if (!g) return null;
    const active = this.activeIds();
    const impostors = active.filter((id) => g.impostorIds.has(id)).length;
    return checkWinner(impostors, active.length - impostors);
  }

  private endMatch(winner: 'crew' | 'impostors') {
    const g = this.game!;
    clearTimeout(this.phaseTimer);
    g.voting = null;
    g.result = {
      winner,
      impostors: g.impostorSnapshot,
      word: g.word.word,
      hint: g.hintEnabled ? g.word.hint : null,
      themeName: themeName(g.word.themeId),
      stats: {
        durationSec: Math.round((Date.now() - g.startedAt) / 1000),
        votingRounds: g.votingRounds,
        totalVotes: g.totalVotes,
        eliminations: g.eliminations.map(({ id, ...rest }) => ({ playerId: id, ...rest })),
      },
    };
    this.notice = null;
    this.setPhase('ended');
    for (const p of this.players.values()) if (!p.connected) this.scheduleRemoval(p);
  }

  private setPhase(phase: Phase) {
    this.phase = phase;
    this.touch();
  }

  private snapshot(p: Player): PlayerSnapshot {
    return { id: p.id, name: p.name, avatar: p.avatar, color: p.color };
  }

  private touch() {
    this.lastActivity = Date.now();
    this.hooks.changed(this);
  }

  destroy() {
    clearTimeout(this.phaseTimer);
    for (const p of this.players.values()) {
      clearTimeout(p.removalTimer);
      clearTimeout(p.hostTimer);
    }
  }

  // ───────────────────────── visão individual ─────────────────────────

  /**
   * Monta o estado que UM jogador pode ver. Palavra, dica e papéis de outros
   * participantes nunca entram aqui (exceto no resultado final).
   */
  viewFor(playerId: string): RoomView {
    const g = this.game;
    const inMatch = !!g && this.phase !== 'lobby';
    const players: PublicPlayer[] = [...this.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      color: p.color,
      isHost: p.id === this.hostId,
      connected: p.connected,
      inGame: inMatch && g!.participants.has(p.id),
      eliminated: inMatch && g!.eliminated.has(p.id),
      ready: this.phase === 'reveal' && !!g && g.ready.has(p.id),
    }));

    let priv: PrivateInfo | null = null;
    if (inMatch && g!.participants.has(playerId)) {
      priv = g!.impostorIds.has(playerId)
        ? { role: 'impostor', hint: g!.hintEnabled ? g!.word.hint : null }
        : { role: 'crew', word: g!.word.word, themeName: themeName(g!.word.themeId) };
    }

    let voting: VotingView | null = null;
    if (this.phase === 'voting' && g?.voting) {
      const v = g.voting;
      const eligible = this.activeIds().filter((id) => this.players.get(id)?.connected || v.votes.has(id));
      voting = {
        round: v.round,
        isRunoff: v.isRunoff,
        candidates: v.candidates.filter((id) => this.players.has(id)),
        votesCast: v.votes.size,
        votersTotal: eligible.length,
        myVote: v.votes.get(playerId) ?? null,
        canVote: this.isActive(playerId) && !v.votes.has(playerId),
      };
    }

    const voters = inMatch ? this.activeConnectedIds().length : 0;
    return {
      code: this.code,
      you: playerId,
      hostId: this.hostId,
      phase: this.phase,
      matchNumber: this.matchNumber,
      settings: this.settings,
      players,
      voteRequests: g && this.phase === 'playing' ? [...g.voteRequests].filter((id) => this.isActive(id)).length : 0,
      voteThreshold: voteThreshold(voters),
      iRequestedVote: !!g && g.voteRequests.has(playerId),
      voting,
      elimination: this.phase === 'elimination' ? g?.lastElimination ?? null : null,
      result: this.phase === 'ended' ? g?.result ?? null : null,
      private: priv,
      notice: this.notice,
    };
  }
}
