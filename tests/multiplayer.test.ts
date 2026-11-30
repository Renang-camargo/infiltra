/**
 * Teste de integração real: sobe o servidor e conecta vários clientes Socket.IO,
 * percorrendo os critérios obrigatórios de entrega (seção 17).
 */
process.env.ELIMINATION_MS = '150';
process.env.LOBBY_GRACE_MS = '400';
process.env.HOST_GRACE_MS = '200';

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { io as connect, type Socket } from 'socket.io-client';
import { voteThreshold } from '../shared/rules.js';
import type { Ack, RoomView } from '../shared/types.js';

const { createGameServer } = await import('../server/index.js');
const server = createGameServer();
await new Promise<void>((r) => server.http.listen(0, r));
const URL = `http://localhost:${(server.http.address() as AddressInfo).port}`;

class Client {
  socket: Socket;
  state: RoomView | null = null;
  left: string | null = null;
  private waiters: (() => void)[] = [];

  constructor(public name: string, public token = randomUUID()) {
    this.socket = this.open();
  }

  open() {
    const s = connect(URL, { auth: { token: this.token }, transports: ['websocket'], forceNew: true });
    s.on('room:state', (v: RoomView) => {
      this.state = v;
      this.waiters.forEach((w) => w());
    });
    s.on('room:left', ({ reason }) => (this.left = reason));
    this.socket = s;
    return s;
  }

  async emit<T = object>(event: string, payload?: unknown): Promise<Ack<T>> {
    return this.socket.timeout(3000).emitWithAck(event, payload);
  }

  get id() {
    return this.state!.you;
  }

  until(pred: (s: RoomView) => boolean, label = 'condição'): Promise<RoomView> {
    return new Promise((resolve, reject) => {
      const check = () => {
        if (this.state && pred(this.state)) {
          clearTimeout(timer);
          this.waiters = this.waiters.filter((w) => w !== check);
          resolve(this.state);
        }
      };
      const timer = setTimeout(() => reject(new Error(`[${this.name}] timeout esperando: ${label}`)), 3000);
      this.waiters.push(check);
      check();
    });
  }
}

const profile = (name: string, avatar = 0) => ({ name, avatar });
let passed = 0;
async function step(title: string, fn: () => Promise<void>) {
  await fn();
  passed++;
  console.log(`  ✔ ${title}`);
}
const all = (cs: Client[], pred: (s: RoomView) => boolean, label?: string) =>
  Promise.all(cs.map((c) => c.until(pred, label)));
const close = (cs: Client[]) => cs.forEach((c) => c.socket.close());

console.log('Teste multiplayer INFILTRA');

// ─────────────────────────── Sala cheia (12) ───────────────────────────
const host = new Client('Host');
let code = '';
const guests: Client[] = [];

await step('1. Criar uma sala e receber um código válido', async () => {
  const res = await host.emit<{ code: string }>('room:create', { profile: profile('Host', 3) });
  assert.ok(res.ok);
  code = res.code;
  assert.match(code, /^[A-Z2-9]{5}$/);
  const s = await host.until((s) => s.code === code);
  assert.equal(s.hostId, host.id);
});

await step('2. Entrar na sala usando outro cliente / código inexistente', async () => {
  const bad = new Client('Bad');
  const r = await bad.emit('room:join', { code: 'ZZZZZ', profile: profile('X') });
  assert.equal(r.ok, false);
  bad.socket.close();
  const g = new Client('G1');
  const res = await g.emit('room:join', { code: code.toLowerCase(), profile: profile('Host') });
  assert.ok(res.ok);
  guests.push(g);
  const s = await host.until((s) => s.players.length === 2, '2 jogadores');
  assert.equal(s.players[1].name, 'Host 2', 'nomes duplicados recebem sufixo');
});

await step('Lotação padrão (8) é respeitada e só o host altera configurações', async () => {
  for (let i = 2; i <= 7; i++) {
    const g = new Client(`G${i}`);
    assert.ok((await g.emit('room:join', { code, profile: profile(`G${i}`, i) })).ok);
    guests.push(g);
  }
  const extra = new Client('Extra');
  const r = await extra.emit('room:join', { code, profile: profile('Extra') });
  assert.deepEqual(r, { ok: false, error: 'A sala está lotada.' });
  extra.socket.close();
  const denied = await guests[0].emit('room:settings', { maxPlayers: 12 });
  assert.equal(denied.ok, false);
  assert.ok((await host.emit('room:settings', { maxPlayers: 12 })).ok);
});

await step('3/4. Conectar 12 jogadores e impedir o 13º', async () => {
  for (let i = 8; i <= 11; i++) {
    const g = new Client(`G${i}`);
    assert.ok((await g.emit('room:join', { code, profile: profile(`G${i}`, i) })).ok);
    guests.push(g);
  }
  await host.until((s) => s.players.length === 12, '12 jogadores');
  const g13 = new Client('G13');
  const r = await g13.emit('room:join', { code, profile: profile('G13') });
  assert.equal(r.ok, false);
  assert.match((r as { error: string }).error, /lotada/);
  g13.socket.close();
  const shrink = await host.emit('room:settings', { maxPlayers: 10 });
  assert.equal(shrink.ok, false, 'não pode reduzir abaixo dos presentes');
});

const everyone = () => [host, ...guests];

await step('5. Configurar quantidade de impostores e temas', async () => {
  assert.equal((await host.emit('room:settings', { impostors: 4 })).ok, false);
  assert.ok((await host.emit('room:settings', { impostors: 3, themes: ['clash', 'futebol'], impostorHint: true })).ok);
  await all(everyone(), (s) => s.settings.impostors === 3 && s.settings.themes.length === 2);
  assert.equal((await guests[0].emit('game:start')).ok, false, 'não-host não inicia');
});

let word = '';
let impostors: Client[] = [];
let crew: Client[] = [];

await step('6/7/8. Sorteio sem duplicidade, mesma palavra para todos, dica só para impostores', async () => {
  assert.ok((await host.emit('game:start')).ok);
  await all(everyone(), (s) => s.phase === 'reveal' && !!s.private, 'reveal');
  impostors = everyone().filter((c) => c.state!.private!.role === 'impostor');
  crew = everyone().filter((c) => c.state!.private!.role === 'crew');
  assert.equal(impostors.length, 3);
  assert.equal(crew.length, 9);
  assert.equal(new Set(impostors.map((c) => c.id)).size, 3);
  const words = new Set(crew.map((c) => c.state!.private!.word));
  assert.equal(words.size, 1, 'todos os comuns recebem a mesma palavra');
  word = [...words][0]!;
  const hints = new Set(impostors.map((c) => c.state!.private!.hint));
  assert.equal(hints.size, 1);
  assert.ok([...hints][0], 'impostores recebem a dica');
  for (const imp of impostors) {
    assert.equal(imp.state!.private!.word, undefined);
    assert.ok(!JSON.stringify(imp.state).includes(`"${word}"`), 'a palavra nunca chega ao impostor');
  }
  const hint = [...hints][0]!;
  for (const c of crew) {
    assert.ok(!JSON.stringify(c.state).includes(`"${hint}"`), 'a dica nunca chega aos comuns');
    assert.ok(!JSON.stringify(c.state).includes('"impostor"'), 'comuns não veem papéis de outros');
  }
});

await step('Todos confirmam a revelação → partida em andamento', async () => {
  for (const c of everyone()) assert.ok((await c.emit('game:ready')).ok);
  await all(everyone(), (s) => s.phase === 'playing', 'playing');
});

await step('9. Votação só abre ao atingir mais de 70% dos pedidos (12 → 9)', async () => {
  assert.equal(voteThreshold(5), 4);
  assert.equal(voteThreshold(8), 6);
  assert.equal(voteThreshold(10), 8);
  assert.equal(voteThreshold(12), 9);
  const list = everyone();
  for (let i = 0; i < 8; i++) assert.ok((await list[i].emit('vote:request')).ok);
  const dup = await list[0].emit('vote:request');
  assert.equal(dup.ok, false, 'pedido duplicado bloqueado');
  const s = await host.until((s) => s.voteRequests === 8);
  assert.equal(s.phase, 'playing');
  assert.equal(s.voteThreshold, 9);
  assert.ok((await list[8].emit('vote:request')).ok);
  await all(list, (s) => s.phase === 'voting', 'voting');
});

await step('10/11/12/13. Votos únicos, sem autovoto, elimina o mais votado e revela sem palavra/dica', async () => {
  const target = crew[0];
  const self = await target.emit('vote:cast', target.id);
  assert.equal(self.ok, false, 'não vota em si mesmo');
  for (const c of everyone()) {
    const choice = c === target ? crew[1].id : target.id;
    assert.ok((await c.emit('vote:cast', choice)).ok);
    if (c === host) {
      assert.equal((await c.emit('vote:cast', crew[1].id)).ok, false, 'voto duplicado bloqueado');
      const s = await host.until((s) => s.voting?.votesCast === 1);
      assert.equal(s.voting!.myVote, choice);
      const other = await guests[0].until((s) => s.voting?.votesCast === 1);
      if (guests[0] !== target) assert.equal(other.voting!.myVote, null, 'ninguém vê o voto dos outros');
      assert.deepEqual(Object.keys(other.voting!).sort(), ['canVote', 'candidates', 'isRunoff', 'myVote', 'round', 'votersTotal', 'votesCast']);
    }
  }
  const s = await host.until((s) => s.phase === 'elimination', 'eliminação');
  assert.equal(s.elimination!.playerId, target.id);
  assert.equal(s.elimination!.wasImpostor, false);
  const raw = JSON.stringify(s.elimination);
  assert.ok(!raw.includes(word), 'eliminação não revela a palavra');
  await all(everyone(), (s) => s.phase === 'playing', 'volta ao jogo');
  const t = target.state!;
  assert.ok(t.players.find((p) => p.id === target.id)!.eliminated, 'eliminado continua na sala');
  assert.equal((await target.emit('vote:request')).ok, false, 'eliminado não pede votação');
});

await step('Empate gera nova votação somente entre os empatados', async () => {
  const active = everyone().filter((c) => !c.state!.players.find((p) => p.id === c.id)!.eliminated);
  assert.equal(active.length, 11);
  for (const c of active.slice(0, 8)) assert.ok((await c.emit('vote:request')).ok); // 11 → 8 pedidos
  await all(everyone(), (s) => s.phase === 'voting');
  const [a, b, third] = [impostors[0], crew[1], crew[2]];
  // A e B votam um no outro; 8 jogadores dividem 4/4; 1 voto vai para um terceiro → empate 5×5.
  const others = active.filter((c) => c !== a && c !== b);
  const toThird = others.find((c) => c !== third)!;
  let toA = 0;
  for (const c of active) {
    let choice: string;
    if (c === a) choice = b.id;
    else if (c === b) choice = a.id;
    else if (c === toThird) choice = third.id;
    else choice = toA++ < 4 ? a.id : b.id;
    assert.ok((await c.emit('vote:cast', choice)).ok);
  }
  const s = await host.until((s) => s.phase === 'voting' && !!s.voting?.isRunoff, 'desempate');
  assert.deepEqual(new Set(s.voting!.candidates), new Set([a.id, b.id]));
  assert.match(s.notice ?? '', /Empate/);
  for (const c of active) assert.ok((await c.emit('vote:cast', c === a ? b.id : a.id)).ok);
  const e = await host.until((s) => s.phase === 'elimination');
  assert.equal(e.elimination!.playerId, a.id);
  assert.equal(e.elimination!.wasImpostor, true);
  await host.until((s) => s.phase === 'playing');
});

await step('14. Partida encerra quando todos os impostores são eliminados', async () => {
  for (const imp of impostors.slice(1)) {
    await host.until((s) => s.phase === 'playing', 'playing');
    const active = everyone().filter((c) => !host.state!.players.find((p) => p.id === c.id)!.eliminated);
    const need = voteThreshold(active.length);
    for (const c of active.slice(0, need)) assert.ok((await c.emit('vote:request')).ok);
    await host.until((s) => s.phase === 'voting');
    for (const c of active) {
      const choice = c === imp ? active.find((x) => x !== imp)!.id : imp.id;
      assert.ok((await c.emit('vote:cast', choice)).ok);
    }
    await host.until((s) => s.phase === 'elimination' && s.elimination!.playerId === imp.id);
  }
  const s = await host.until((s) => s.phase === 'ended', 'fim');
  assert.equal(s.result!.winner, 'crew');
  assert.equal(s.result!.word, word);
  assert.deepEqual(new Set(s.result!.impostors.map((i) => i.id)), new Set(impostors.map((c) => c.id)));
  assert.equal(s.result!.stats.eliminations.length, 4);
});

await step('15. Jogar novamente: nova partida na mesma sala com novo sorteio', async () => {
  assert.ok((await host.emit('game:start')).ok);
  await all(everyone(), (s) => s.phase === 'reveal' && s.matchNumber === 2 && !!s.private);
  const s = host.state!;
  assert.ok(s.players.every((p) => !p.eliminated));
  const crewWord = everyone().map((c) => c.state!.private?.word).find(Boolean);
  assert.notEqual(crewWord, word, 'palavra não se repete entre partidas seguidas');
});

await step('Host sai → liderança transferida automaticamente', async () => {
  await host.emit('room:leave');
  const s = await guests[0].until((s) => s.hostId !== host.id && s.players.length === 11);
  assert.ok(s.players.find((p) => p.id === s.hostId)!.connected);
  close(everyone());
});

// ─────────────────────── Vitória dos impostores / sem dica ───────────────────────
await step('Impostores vencem quando igualam os comuns; dica desativada não envia nada', async () => {
  const h = new Client('H');
  const r = await h.emit<{ code: string }>('room:create', { profile: profile('H') });
  assert.ok(r.ok);
  const others = [new Client('A'), new Client('B')];
  for (const c of others) assert.ok((await c.emit('room:join', { code: r.code, profile: profile(c.name) })).ok);
  assert.ok((await h.emit('room:settings', { impostorHint: false, impostors: 1 })).ok);
  assert.ok((await h.emit('room:settings', { impostors: 3 })).ok);
  assert.equal((await h.emit('game:start')).ok, false, 'impostores precisam ser minoria');
  assert.ok((await h.emit('room:settings', { impostors: 1 })).ok);
  assert.ok((await h.emit('game:start')).ok);
  const ps = [h, ...others];
  await all(ps, (s) => s.phase === 'reveal' && !!s.private);
  const imp = ps.find((c) => c.state!.private!.role === 'impostor')!;
  assert.equal(imp.state!.private!.hint, null);
  assert.equal(Object.keys(imp.state!.private!).filter((k) => k !== 'role' && k !== 'hint').length, 0);
  for (const c of ps) await c.emit('game:ready');
  await all(ps, (s) => s.phase === 'playing');
  for (const c of ps) await c.emit('vote:request'); // 3 → precisa de 3
  await all(ps, (s) => s.phase === 'voting');
  const victim = ps.find((c) => c !== imp)!;
  for (const c of ps) await c.emit('vote:cast', c === victim ? imp.id : victim.id);
  const s = await h.until((s) => s.phase === 'ended');
  assert.equal(s.result!.winner, 'impostors');
  assert.equal(s.result!.hint, null);
  close(ps);
});

// ─────────────────────── Kick, reconexão ───────────────────────
await step('Host remove jogador no lobby; removido não volta', async () => {
  const h = new Client('H');
  const r = await h.emit<{ code: string }>('room:create', { profile: profile('H') });
  assert.ok(r.ok);
  const k = new Client('K');
  await k.emit('room:join', { code: r.code, profile: profile('K') });
  const st = await h.until((s) => s.players.length === 2);
  const kid = st.players[1].id;
  assert.equal((await k.emit('room:kick', h.id)).ok, false, 'só o host remove');
  assert.ok((await h.emit('room:kick', kid)).ok);
  await h.until((s) => s.players.length === 1);
  assert.match(k.left ?? '', /removido/);
  const again = await k.emit('room:join', { code: r.code, profile: profile('K') });
  assert.equal(again.ok, false);
  close([h, k]);
});

await step('Reconexão após queda mantém o jogador e o papel', async () => {
  const h = new Client('H');
  const r = await h.emit<{ code: string }>('room:create', { profile: profile('H') });
  assert.ok(r.ok);
  const a = new Client('A');
  const b = new Client('B');
  await a.emit('room:join', { code: r.code, profile: profile('A') });
  await b.emit('room:join', { code: r.code, profile: profile('B') });
  await h.until((s) => s.players.length === 3);
  await h.emit('game:start');
  await a.until((s) => s.phase === 'reveal' && !!s.private);
  const before = { id: a.id, priv: JSON.stringify(a.state!.private) };
  a.socket.close();
  await h.until((s) => !s.players.find((p) => p.id === before.id)!.connected, 'queda detectada');
  a.state = null;
  a.open();
  await new Promise((res) => a.socket.once('connect', () => res(null)));
  assert.ok((await a.emit('session:resume', { code: r.code })).ok);
  const s = await a.until((s) => s.phase === 'reveal');
  assert.equal(s.you, before.id);
  assert.equal(JSON.stringify(s.private), before.priv);
  await h.until((s) => s.players.find((p) => p.id === before.id)!.connected, 'reconectado');
  close([h, a, b]);
});

console.log(`\n✔ ${passed} cenários aprovados.`);
server.io.close();
server.http.close();
process.exit(0);
