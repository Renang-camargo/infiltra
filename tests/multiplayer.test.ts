/**
 * Teste de integração real: sobe o servidor e conecta vários clientes Socket.IO,
 * percorrendo os critérios obrigatórios de entrega (funcionalidades originais + 16 jogadores).
 */
process.env.ELIMINATION_MS = '150';
process.env.LOBBY_GRACE_MS = '400';
process.env.HOST_GRACE_MS = '200';

import assert from 'node:assert/strict';
import { voteThreshold } from '../shared/rules.js';
import { Client, all, close, makeStep, profile, startServer } from './harness.js';

const { server, url } = await startServer();
const T = makeStep();
const C = (name: string) => new Client(url, name);

console.log('Teste multiplayer INFILTRA (funcionalidades originais)');

// ─────────────────────────── Sala cheia (16) ───────────────────────────
const host = C('Host');
let code = '';
const guests: Client[] = [];

await T.step('1. Criar uma sala (modo obrigatório) e receber um código válido', async () => {
  const noMode = await host.emit('room:create', { profile: profile('Host', 3) });
  assert.equal(noMode.ok, false, 'sem modo de jogo não cria');
  const res = await host.emit<{ code: string }>('room:create', { profile: profile('Host', 3), mode: 'local' });
  assert.ok(res.ok);
  code = res.code;
  assert.match(code, /^[A-Z2-9]{5}$/);
  const s = await host.until((s) => s.code === code);
  assert.equal(s.hostId, host.id);
  assert.equal(s.settings.mode, 'local');
});

await T.step('2. Entrar na sala usando outro cliente / código inexistente', async () => {
  const bad = C('Bad');
  const r = await bad.emit('room:join', { code: 'ZZZZZ', profile: profile('X') });
  assert.equal(r.ok, false);
  bad.socket.close();
  const g = C('G1');
  const res = await g.emit('room:join', { code: code.toLowerCase(), profile: profile('Host') });
  assert.ok(res.ok);
  guests.push(g);
  const s = await host.until((s) => s.players.length === 2, '2 jogadores');
  assert.equal(s.players[1].name, 'Host 2', 'nomes duplicados recebem sufixo');
});

await T.step('Lotação padrão (8) é respeitada e só o host altera configurações', async () => {
  for (let i = 2; i <= 7; i++) {
    const g = C(`G${i}`);
    assert.ok((await g.emit('room:join', { code, profile: profile(`G${i}`, i) })).ok);
    guests.push(g);
  }
  const extra = C('Extra');
  const r = await extra.emit('room:join', { code, profile: profile('Extra') });
  assert.deepEqual(r, { ok: false, error: 'A sala está lotada.' });
  extra.socket.close();
  const denied = await guests[0].emit('room:settings', { maxPlayers: 16 });
  assert.equal(denied.ok, false);
  assert.equal((await host.emit('room:settings', { maxPlayers: 17 })).ok, false, 'máximo é 16');
  assert.ok((await host.emit('room:settings', { maxPlayers: 16 })).ok);
});

await T.step('3/4. Conectar 16 jogadores (host incluído) e impedir o 17º', async () => {
  for (let i = 8; i <= 15; i++) {
    const g = C(`G${i}`);
    assert.ok((await g.emit('room:join', { code, profile: profile(`G${i}`, i) })).ok);
    guests.push(g);
  }
  const s16 = await host.until((s) => s.players.length === 16, '16 jogadores');
  assert.equal(new Set(s16.players.map((p) => p.color)).size, 16, 'cor exclusiva para cada um dos 16');
  const g17 = C('G17');
  const check = await g17.emit('room:check', { code });
  assert.equal(check.ok, false, 'verificação prévia já acusa sala lotada');
  const r = await g17.emit('room:join', { code, profile: profile('G17') });
  assert.equal(r.ok, false);
  assert.match((r as { error: string }).error, /lotada/);
  g17.socket.close();
  const shrink = await host.emit('room:settings', { maxPlayers: 10 });
  assert.equal(shrink.ok, false, 'não pode reduzir abaixo dos presentes');
});

const everyone = () => [host, ...guests];

await T.step('5. Configurar quantidade de impostores e temas', async () => {
  assert.equal((await host.emit('room:settings', { impostors: 4 })).ok, false);
  assert.ok((await host.emit('room:settings', { impostors: 3, themes: ['clash', 'futebol'], impostorHint: true })).ok);
  await all(everyone(), (s) => s.settings.impostors === 3 && s.settings.themes.length === 2);
  assert.equal((await guests[0].emit('game:start')).ok, false, 'não-host não inicia');
});

let word = '';
let impostors: Client[] = [];
let crew: Client[] = [];

await T.step('6/7/8. Sorteio sem duplicidade, mesma palavra para todos, dica só para impostores', async () => {
  assert.ok((await host.emit('game:start')).ok);
  await all(everyone(), (s) => s.phase === 'reveal' && !!s.private, 'reveal');
  impostors = everyone().filter((c) => c.state!.private!.role === 'impostor');
  crew = everyone().filter((c) => c.state!.private!.role === 'crew');
  assert.equal(impostors.length, 3);
  assert.equal(crew.length, 13);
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
  assert.equal(host.state!.eliminationTarget, 5, '3 impostores → meta de 5 eliminações');
  assert.equal(host.state!.turn, null, 'modo local não tem turnos');
});

await T.step('Todos confirmam a revelação → partida em andamento', async () => {
  for (const c of everyone()) assert.ok((await c.emit('game:ready')).ok);
  await all(everyone(), (s) => s.phase === 'playing', 'playing');
});

await T.step('9. Votação só abre ao atingir mais de 70% dos pedidos (16 → 12)', async () => {
  assert.equal(voteThreshold(5), 4);
  assert.equal(voteThreshold(8), 6);
  assert.equal(voteThreshold(10), 8);
  assert.equal(voteThreshold(12), 9);
  assert.equal(voteThreshold(16), 12);
  const list = everyone();
  for (let i = 0; i < 11; i++) assert.ok((await list[i].emit('vote:request')).ok);
  const dup = await list[0].emit('vote:request');
  assert.equal(dup.ok, false, 'pedido duplicado bloqueado');
  const s = await host.until((s) => s.voteRequests === 11);
  assert.equal(s.phase, 'playing');
  assert.equal(s.voteThreshold, 12);
  assert.ok((await list[11].emit('vote:request')).ok);
  await all(list, (s) => s.phase === 'voting', 'voting');
});

await T.step('10/11/12/13. Votos únicos, sem autovoto, elimina o mais votado e revela sem palavra/dica', async () => {
  const target = crew[0];
  const self = await target.emit('vote:cast', target.id);
  assert.equal(self.ok, false, 'não vota em si mesmo');
  const v0 = host.state!.voting!;
  assert.equal(v0.durationMs, 120_000, 'votação de 2 minutos');
  assert.ok(Math.abs(v0.endsAt - v0.durationMs - host.state!.serverNow) < 5000, 'cronômetro controlado pelo servidor');
  assert.equal(host.state!.chat, null, 'modo local não tem chat de votação');
  for (const c of everyone()) {
    const choice = c === target ? crew[1].id : target.id;
    assert.ok((await c.emit('vote:cast', choice)).ok);
    if (c === host) {
      assert.equal((await c.emit('vote:cast', crew[1].id)).ok, false, 'voto duplicado bloqueado');
      const s = await host.until((s) => s.voting?.votesCast === 1);
      assert.equal(s.voting!.myVote, choice);
      const other = await guests[0].until((s) => s.voting?.votesCast === 1);
      if (guests[0] !== target) assert.equal(other.voting!.myVote, null, 'ninguém vê o voto dos outros');
      assert.deepEqual(Object.keys(other.voting!).sort(), ['canVote', 'candidates', 'durationMs', 'endsAt', 'isRunoff', 'myVote', 'round', 'votersTotal', 'votesCast']);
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
  assert.equal(host.state!.eliminationsCount, 1);
});

await T.step('Empate gera nova votação (desempate de 30 s) somente entre os empatados', async () => {
  const active = everyone().filter((c) => !c.state!.players.find((p) => p.id === c.id)!.eliminated);
  assert.equal(active.length, 15);
  for (const c of active.slice(0, voteThreshold(15))) assert.ok((await c.emit('vote:request')).ok);
  await all(everyone(), (s) => s.phase === 'voting');
  const [a, b, third] = [impostors[0], crew[1], crew[2]];
  // A e B votam um no outro; os demais dividem igualmente; 1 voto vai para um terceiro → empate.
  const others = active.filter((c) => c !== a && c !== b);
  const toThird = others.find((c) => c !== third)!;
  const half = (others.length - 1) / 2;
  let toA = 0;
  for (const c of active) {
    let choice: string;
    if (c === a) choice = b.id;
    else if (c === b) choice = a.id;
    else if (c === toThird) choice = third.id;
    else choice = toA++ < half ? a.id : b.id;
    assert.ok((await c.emit('vote:cast', choice)).ok);
  }
  const s = await host.until((s) => s.phase === 'voting' && !!s.voting?.isRunoff, 'desempate');
  assert.deepEqual(new Set(s.voting!.candidates), new Set([a.id, b.id]));
  assert.equal(s.voting!.durationMs, 30_000, 'desempate de 30 segundos');
  assert.match(s.notice ?? '', /Empate/);
  for (const c of active) assert.ok((await c.emit('vote:cast', c === a ? b.id : a.id)).ok);
  const e = await host.until((s) => s.phase === 'elimination');
  assert.equal(e.elimination!.playerId, a.id);
  assert.equal(e.elimination!.wasImpostor, true);
  await host.until((s) => s.phase === 'playing');
});

await T.step('14. Comuns vencem ao eliminar todos os impostores antes da meta', async () => {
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
  assert.equal(s.result!.stats.eliminations.length, 4, '4 eliminações < meta de 5');
});

await T.step('15. Jogar novamente: nova partida na mesma sala com novo sorteio', async () => {
  assert.ok((await host.emit('game:start')).ok);
  await all(everyone(), (s) => s.phase === 'reveal' && s.matchNumber === 2 && !!s.private);
  const s = host.state!;
  assert.ok(s.players.every((p) => !p.eliminated));
  assert.equal(s.eliminationsCount, 0);
  const crewWord = everyone().map((c) => c.state!.private?.word).find(Boolean);
  assert.notEqual(crewWord, word, 'palavra não se repete entre partidas seguidas');
});

await T.step('Host sai → liderança transferida automaticamente', async () => {
  await host.emit('room:leave');
  const s = await guests[0].until((s) => s.hostId !== host.id && s.players.length === 15);
  assert.ok(s.players.find((p) => p.id === s.hostId)!.connected);
  close(everyone());
});

await T.step('Dica desativada não envia nenhuma informação ao impostor', async () => {
  const h = C('H');
  const r = await h.emit<{ code: string }>('room:create', { profile: profile('H'), mode: 'local' });
  assert.ok(r.ok);
  const others = [C('A'), C('B')];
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
  close(ps);
});

// ─────────────────────── Kick, reconexão ───────────────────────
await T.step('Host remove jogador no lobby; removido não volta', async () => {
  const h = C('H');
  const r = await h.emit<{ code: string }>('room:create', { profile: profile('H'), mode: 'local' });
  assert.ok(r.ok);
  const k = C('K');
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

await T.step('Reconexão após queda mantém o jogador e o papel', async () => {
  const h = C('H');
  const r = await h.emit<{ code: string }>('room:create', { profile: profile('H'), mode: 'local' });
  assert.ok(r.ok);
  const a = C('A');
  const b = C('B');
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

console.log(`\n✔ ${T.passed} cenários aprovados.`);
server.io.close();
server.http.close();
process.exit(0);
