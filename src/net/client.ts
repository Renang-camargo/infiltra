import { io, type Socket } from 'socket.io-client';
import type { GameMode } from '../../shared/rules';
import type { Ack, Profile, ReactionEvent, RoomPreview, RoomSettings, RoomView } from '../../shared/types';
import { playSfx } from '../audio/audio';
import { createStore, randomToken, useStore } from '../lib/store';

export type Conn = 'connecting' | 'online' | 'offline';
export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'error' | 'success';
}

interface NetState {
  conn: Conn;
  room: RoomView | null;
  toasts: Toast[];
}

export const net = createStore<NetState>({ conn: 'connecting', room: null, toasts: [] });
export const useNet = () => useStore(net);

// Identidade da sessão: uma por aba (sessionStorage sobrevive a recarregar a página).
const TOKEN_KEY = 'infiltra:token';
const ROOM_KEY = 'infiltra:room';
function sessionGet(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
function sessionSet(key: string, value: string | null) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    /* ignora */
  }
}

let token = sessionGet(TOKEN_KEY);
if (!token) {
  token = randomToken();
  sessionSet(TOKEN_KEY, token);
}

const socket: Socket = io(import.meta.env.VITE_SERVER_URL ?? undefined, {
  auth: { token },
  transports: ['websocket', 'polling'],
  reconnectionDelay: 500,
  reconnectionDelayMax: 3000,
});

let toastId = 0;
export function toast(text: string, tone: Toast['tone'] = 'info') {
  const id = ++toastId;
  net.set((s) => ({ ...s, toasts: [...s.toasts.slice(-2), { id, text, tone }] }));
  window.setTimeout(() => net.set((s) => ({ ...s, toasts: s.toasts.filter((t) => t.id !== id) })), 3800);
}

function setRoom(room: RoomView | null) {
  sessionSet(ROOM_KEY, room ? room.code : null);
  net.set((s) => ({ ...s, room }));
}

socket.on('connect', async () => {
  net.set((s) => ({ ...s, conn: 'online' }));
  const code = sessionGet(ROOM_KEY);
  if (code) {
    const res = await emit('session:resume', { code }, { silent: true });
    if (!res.ok) {
      setRoom(null);
      if (net.get().room === null) toast('Sua sessão na sala expirou.', 'info');
    }
  }
});
socket.on('disconnect', () => net.set((s) => ({ ...s, conn: 'offline' })));
socket.io.on('reconnect_attempt', () => net.set((s) => ({ ...s, conn: 'connecting' })));
socket.on('connect_error', () => net.set((s) => ({ ...s, conn: 'offline' })));

socket.on('room:state', (room: RoomView) => {
  const prev = net.get().room;
  if (prev && room.players.length > prev.players.length) playSfx('join');
  // diferença entre o relógio do servidor e o local (os cronômetros vêm do servidor)
  clockOffset = room.serverNow - Date.now();
  setRoom(room);
});

/** Reações: eventos efêmeros, mantidos por poucos segundos para a animação. */
export const reactions = createStore<ReactionEvent[]>([]);
export const useReactions = () => useStore(reactions);
const REACTION_TTL = 3200;
socket.on('room:reaction', (e: ReactionEvent) => {
  reactions.set((list) => [...list.slice(-30), e]);
  window.setTimeout(() => reactions.set((list) => list.filter((r) => r.id !== e.id)), REACTION_TTL);
});

let clockOffset = 0;
/** "Agora" no relógio do servidor. */
export const serverNow = () => Date.now() + clockOffset;
socket.on('room:left', ({ reason }: { reason: string }) => {
  setRoom(null);
  toast(reason, 'error');
});

async function emit<T = object>(event: string, payload?: unknown, opts: { silent?: boolean } = {}): Promise<Ack<T>> {
  if (!socket.connected) {
    const res = { ok: false as const, error: 'Sem conexão com o servidor. Tentando reconectar…' };
    if (!opts.silent) toast(res.error, 'error');
    return res;
  }
  try {
    const res: Ack<T> = await socket.timeout(6000).emitWithAck(event, payload);
    if (!res.ok && !opts.silent) {
      toast(res.error, 'error');
      playSfx('error');
    }
    return res;
  } catch {
    const res = { ok: false as const, error: 'O servidor demorou para responder.' };
    if (!opts.silent) toast(res.error, 'error');
    return res;
  }
}

export const api = {
  createRoom: (profile: Profile, mode: GameMode) => emit<{ code: string }>('room:create', { profile, mode }),
  checkRoom: (code: string) => emit<{ room: RoomPreview }>('room:check', { code }, { silent: true }),
  joinRoom: (code: string, profile: Profile) => emit<{ code: string }>('room:join', { code, profile }, { silent: true }),
  async leaveRoom() {
    await emit('room:leave', undefined, { silent: true });
    setRoom(null);
  },
  updateProfile: (profile: Profile) => emit('profile:update', profile, { silent: true }),
  updateSettings: (patch: Partial<RoomSettings>) => emit('room:settings', patch),
  kick: (playerId: string) => emit('room:kick', playerId),
  start: () => emit('game:start'),
  backToLobby: () => emit('game:lobby'),
  ready: () => emit('game:ready'),
  requestVote: () => emit('vote:request'),
  castVote: (playerId: string) => emit('vote:cast', playerId),
  submitWord: (word: string) => emit('turn:submit', word, { silent: true }),
  sendChat: (text: string) => emit('chat:send', text, { silent: true }),
  sendReaction: (emoji: string) => emit('reaction:send', emoji, { silent: true }),
};
