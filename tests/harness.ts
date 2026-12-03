/** Utilitários compartilhados pelos testes de integração (servidor real + clientes Socket.IO reais). */
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { io as connect, type Socket } from 'socket.io-client';
import type { Ack, ReactionEvent, RoomView } from '../shared/types.js';

export async function startServer() {
  const { createGameServer } = await import('../server/index.js');
  const server = createGameServer();
  await new Promise<void>((r) => server.http.listen(0, r));
  const url = `http://localhost:${(server.http.address() as AddressInfo).port}`;
  return { server, url };
}

export class Client {
  socket!: Socket;
  state: RoomView | null = null;
  left: string | null = null;
  reactions: ReactionEvent[] = [];
  private waiters: (() => void)[] = [];

  constructor(private url: string, public name: string, public token = randomUUID()) {
    this.open();
  }

  open() {
    const s = connect(this.url, { auth: { token: this.token }, transports: ['websocket'], forceNew: true });
    s.on('room:state', (v: RoomView) => {
      this.state = v;
      this.waiters.forEach((w) => w());
    });
    s.on('room:left', ({ reason }) => (this.left = reason));
    s.on('room:reaction', (e: ReactionEvent) => {
      this.reactions.push(e);
      this.waiters.forEach((w) => w());
    });
    this.socket = s;
    return s;
  }

  async emit<T = object>(event: string, payload?: unknown): Promise<Ack<T>> {
    return this.socket.timeout(3000).emitWithAck(event, payload);
  }

  get id() {
    return this.state!.you;
  }

  until(pred: (s: RoomView) => boolean, label = 'condição', ms = 4000): Promise<RoomView> {
    return new Promise((resolve, reject) => {
      const check = () => {
        if (this.state && pred(this.state)) {
          clearTimeout(timer);
          this.waiters = this.waiters.filter((w) => w !== check);
          resolve(this.state);
        }
      };
      const timer = setTimeout(() => reject(new Error(`[${this.name}] timeout esperando: ${label}`)), ms);
      this.waiters.push(check);
      check();
    });
  }
}

export const profile = (name: string, avatar = 0) => ({ name, avatar });
export const all = (cs: Client[], pred: (s: RoomView) => boolean, label?: string, ms?: number) =>
  Promise.all(cs.map((c) => c.until(pred, label, ms)));
export const close = (cs: Client[]) => cs.forEach((c) => c.socket.close());
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function makeStep() {
  let passed = 0;
  return {
    async step(title: string, fn: () => Promise<void>) {
      await fn();
      passed++;
      console.log(`  ✔ ${title}`);
    },
    get passed() {
      return passed;
    },
  };
}

/** Cria uma sala com `n` jogadores (o primeiro é o host) e devolve os clientes. */
export async function makeRoom(url: string, n: number, mode: 'local' | 'online', settings: Record<string, unknown> = {}) {
  const host = new Client(url, 'Host');
  const r = await host.emit<{ code: string }>('room:create', { profile: profile('Host', 0), mode });
  if (!r.ok) throw new Error(r.error);
  if (n > 8) await host.emit('room:settings', { maxPlayers: n });
  const players = [host];
  for (let i = 1; i < n; i++) {
    const c = new Client(url, `P${i}`);
    const j = await c.emit('room:join', { code: r.code, profile: profile(`P${i}`, i % 24) });
    if (!j.ok) throw new Error(j.error);
    players.push(c);
  }
  await host.until((s) => s.players.length === n, `${n} jogadores`);
  if (Object.keys(settings).length) {
    const s = await host.emit('room:settings', settings);
    if (!s.ok) throw new Error(s.error);
  }
  return { code: r.code, host, players };
}

/** Inicia a partida e confirma a revelação de todos. Devolve impostores e comuns. */
export async function startMatch(players: Client[]) {
  const res = await players[0].emit('game:start');
  if (!res.ok) throw new Error(res.error);
  await all(players, (s) => s.phase === 'reveal' && !!s.private, 'reveal');
  for (const c of players) await c.emit('game:ready');
  await all(players, (s) => s.phase === 'playing', 'playing');
  const impostors = players.filter((c) => c.state!.private!.role === 'impostor');
  const crew = players.filter((c) => c.state!.private!.role === 'crew');
  return { impostors, crew };
}

export const isActive = (c: Client, ref: Client) => !ref.state!.players.find((p) => p.id === c.id)?.eliminated;
