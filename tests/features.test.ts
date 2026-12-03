/**
 * Integração das funcionalidades novas, com servidor e clientes reais:
 * modo online (turnos de 30 s, validação de palavras, eliminação por tempo), chat de votação
 * com moderação, reações, cronômetro de votação (120 s / desempate 30 s / sorteio),
 * metas de vitória dos impostores e verificação prévia da sala.
 */
process.env.ELIMINATION_MS = '150';
process.env.LOBBY_GRACE_MS = '400';
process.env.HOST_GRACE_MS = '200';

import assert from 'node:assert/strict';
import { voteThreshold } from '../shared/rules.js';
import { TIMING } from '../server/rooms/Room.js';
import { Client, all, close, isActive, makeRoom, makeStep, sleep, startMatch, startServer } from './harness.js';

const { server, url } = await startServer();
const T = makeStep();
console.log('Teste das funcionalidades novas');

TIMING.turnMs = 60_000;
TIMING.eliminationMs = 150;
TIMING.lobbyGraceMs = 400;
TIMING.hostGraceMs = 200;
TIMING.voteMs = 60_000;
TIMING.runoffMs = 30_000;

const SAFE = ['Sol', 'Mar', 'Vento', 'Pedra', 'Nuvem', 'Areia', 'Ponte', 'Livro', 'Fogo', 'Gelo', 'Trilha', 'Escola', 'Janela', 'Lua', 'Tinta', 'Roda', 'Chave', 'Mesa'];
let safeIdx = 0;
const nextSafe = () => SAFE[safeIdx++ % SAFE.length] + (safeIdx > SAFE.length ? 'x' : '');

// ───────────────────────────── MODO ONLINE ─────────────────────────────
const { code, host, players } = await makeRoom(url, 6, 'online', { impostors: 1, themes: ['animais'], impostorHint: true });
const byId = (id: string) => players.find((c) => c.id === id)!;
const currentId = () => host.state!.turn!.currentId;

await T.step('Verificação prévia da sala (antes da personalização)', async () => {
  const visitor = new Client(url, 'Visitante');
  const bad = await visitor.emit('room:check', { code: 'ZZZZZ' });
  assert.equal(bad.ok, false);
  const ok = await visitor.emit<{ room: { mode: string; players: number; maxPlayers: number } }>('room:check', { code });
  assert.ok(ok.ok);
  assert.equal(ok.room.mode, 'online');
  assert.equal(ok.room.players, 6);
  assert.equal(visitor.state, null, 'verificar não entra na sala');
  assert.equal(host.state!.players.length, 6);
  visitor.socket.close();
});

let impostor!: Client;
let secret = '';
let hint = '';

await T.step('Online: papéis distribuídos e ordem de turnos igual para todos (30 s controlados pelo servidor)', async () => {
  const roles = await startMatch(players);
  impostor = roles.impostors[0];
  secret = roles.crew[0].state!.private!.word!;
  hint = impostor.state!.private!.hint!;
  assert.ok(hint);
  await all(players, (s) => !!s.turn, 'turno');
  const orders = new Set(players.map((c) => JSON.stringify(c.state!.turn!.order)));
  assert.equal(orders.size, 1, 'mesma ordem para todos');
  assert.equal(host.state!.turn!.order.length, 6);
  assert.equal(new Set(players.map((c) => c.state!.turn!.currentId)).size, 1);
  const t = host.state!.turn!;
  assert.equal(t.durationMs, TIMING.turnMs);
  assert.ok(Math.abs(t.endsAt - host.state!.serverNow - t.durationMs) < 2000);
  assert.equal(host.state!.eliminationTarget, 3, '1 impostor → meta de 3 eliminações');
});

await T.step('Online: ninguém envia fora do seu turno; validações no servidor', async () => {
  const cur = byId(currentId());
  const other = players.find((c) => c !== cur)!;
  const out = await other.emit('turn:submit', 'Sol');
  assert.equal(out.ok, false);
  assert.match((out as { error: string }).error, /sua vez/);
  for (const bad of ['duas palavras', '123', 'xkcdqz']) {
    assert.equal((await cur.emit('turn:submit', bad)).ok, false, bad);
  }
  if (cur !== impostor) {
    const r = await cur.emit('turn:submit', secret.split(' ')[0].length >= 4 ? secret.split(' ')[0] : secret);
    if (!/\s/.test(secret)) assert.equal(r.ok, false, 'não pode escrever a palavra secreta');
  }
});

await T.step('Online: rodada completa, palavras em tempo real, impostor usa a dica, repetidas bloqueadas', async () => {
  const first = host.state!.turn!.round;
  const sent: string[] = [];
  for (let i = 0; i < 6; i++) {
    const cur = byId(currentId());
    let w: string;
    if (cur === impostor && !/\s/.test(hint) && !sent.some((s) => s.toLowerCase() === hint.toLowerCase())) w = hint;
    else w = nextSafe();
    if (i === 3) {
      const dup = await cur.emit('turn:submit', sent[0].toUpperCase());
      assert.equal(dup.ok, false, 'palavra repetida bloqueada');
    }
    const r = await cur.emit('turn:submit', w);
    assert.ok(r.ok, `envio de ${cur.name}: ${'error' in r ? r.error : ''}`);
    sent.push(w);
    await all(players, (s) => s.words.length === sent.length, 'palavra sincronizada');
  }
  const words = host.state!.words;
  assert.deepEqual(words.map((w) => w.word), sent);
  assert.equal(new Set(words.map((w) => w.playerId)).size, 6, 'cada um enviou uma palavra');
  await host.until((s) => s.turn?.round === first + 1, 'novo ciclo');
  for (const c of players) {
    const json = JSON.stringify(c.state);
    if (c === impostor) assert.ok(!json.includes(`"${secret}"`), 'impostor não vê a palavra secreta');
    else assert.ok(!json.includes(`"hint":"${hint}"`) && !json.includes(`"${hint}","themeName"`), 'comuns não recebem a dica');
  }
});

await T.step('Online: atualizar a página não reinicia o cronômetro do turno', async () => {
  const x = players[2];
  const before = x.state!.turn!.endsAt;
  x.socket.close();
  await sleep(50);
  x.state = null;
  x.open();
  await new Promise((res) => x.socket.once('connect', () => res(null)));
  assert.ok((await x.emit('session:resume', { code })).ok);
  const s = await x.until((s) => !!s.turn);
  assert.equal(s.turn!.endsAt, before);
});

let timedOut!: Client;
await T.step('Online: quem não responde em 30 s é eliminado automaticamente', async () => {
  TIMING.turnMs = 700;
  const submitAndWait = async () => {
    const was = currentId();
    const n = host.state!.words.length;
    assert.ok((await byId(was).emit('turn:submit', nextSafe())).ok);
    await host.until((s) => s.words.length === n + 1 && !!s.turn, 'próximo turno');
  };
  await submitAndWait(); // o próximo turno já tem 0,7 s
  while (byId(currentId()) === impostor) await submitAndWait();
  timedOut = byId(currentId());
  const s = await host.until((s) => /tempo esgotado/.test(s.notice ?? ''), 'eliminação por tempo', 4000);
  TIMING.turnMs = 60_000;
  // o próximo jogador já recebeu 0,7 s: responde imediatamente
  await byId(s.turn!.currentId).emit('turn:submit', nextSafe());
  assert.ok(s.players.find((p) => p.id === timedOut.id)!.eliminated);
  assert.equal(s.eliminationsCount, 1);
  assert.equal((await timedOut.emit('turn:submit', 'Teste')).ok, false, 'eliminado não envia palavras');
  assert.equal((await timedOut.emit('vote:request')).ok, false, 'eliminado não pede votação');
  assert.ok(!host.state!.turn!.order.includes(timedOut.id) || host.state!.turn!.currentId !== timedOut.id);
});

const active = () => players.filter((c) => isActive(c, host));

await T.step('Chat de votação: mensagens simultâneas, horário, moderação, anti-spam e só para ativos', async () => {
  await host.until((s) => s.phase === 'playing');
  const act = active();
  assert.equal(act.length, 5);
  for (const c of act.slice(0, voteThreshold(5))) assert.ok((await c.emit('vote:request')).ok);
  await all(players, (s) => s.phase === 'voting' && Array.isArray(s.chat), 'chat aberto');
  assert.equal(host.state!.turn, null, 'turnos pausados durante a votação');
  const [a, b, c] = act;
  const results = await Promise.all([a.emit('chat:send', 'acho que foi o pica-pau'), b.emit('chat:send', 'a palavra do P2 foi estranha'), c.emit('chat:send', 'confio no host 👀')]);
  assert.ok(results.every((r) => r.ok));
  await all(players, (s) => (s.chat?.length ?? 0) === 3, 'mensagens para todos');
  const msg = host.state!.chat![0];
  assert.ok(msg.at > 0 && msg.id > 0 && msg.playerId);
  const off = await act[3].emit('chat:send', 'seu idiota');
  assert.equal(off.ok, false, 'ofensa bloqueada');
  assert.equal((await act[3].emit('chat:send', 'vou te matar')).ok, false, 'ameaça bloqueada');
  assert.equal((await act[3].emit('chat:send', 'p 0 r r 4')).ok, false, 'variação bloqueada');
  assert.ok((await act[4].emit('chat:send', 'votem no suspeito')).ok);
  assert.equal((await act[4].emit('chat:send', 'de novo')).ok, false, 'anti-spam');
  assert.equal((await timedOut.emit('chat:send', 'oi gente')).ok, false, 'eliminado não participa do chat');
  assert.equal(host.state!.chat!.length >= 4 ? true : (await host.until((s) => s.chat!.length >= 4)).chat!.length >= 4, true);
});

await T.step('Reações: lista fechada, sincronizadas, anti-spam e também no chat da votação', async () => {
  const act = active();
  const sender = act[1];
  const others = players.filter((c) => c !== sender);
  const before = others.map((c) => c.reactions.length);
  assert.ok((await sender.emit('reaction:send', '🤡')).ok);
  await Promise.all(others.map((c, i) => new Promise<void>((res, rej) => {
    const t0 = Date.now();
    const tick = () => (c.reactions.length > before[i] ? res() : Date.now() - t0 > 2000 ? rej(new Error('reação não chegou')) : setTimeout(tick, 20));
    tick();
  })));
  assert.equal(others[0].reactions.at(-1)!.emoji, '🤡');
  assert.equal(others[0].reactions.at(-1)!.playerId, sender.id);
  assert.equal((await sender.emit('reaction:send', '🔥')).ok, false, 'spam de reações bloqueado');
  assert.equal((await act[2].emit('reaction:send', 'oi')).ok, false, 'texto disfarçado recusado');
  assert.equal((await act[2].emit('reaction:send', '🍕')).ok, false, 'emoji fora da lista recusado');
  assert.equal((await timedOut.emit('reaction:send', '😭')).ok, false, 'eliminado não reage');
  const s = await host.until((s) => !!s.chat?.some((m) => m.reaction && m.text === '🤡'), 'reação no chat');
  assert.ok(s.chat!.some((m) => m.reaction));
});

await T.step('Votação: encerra antes do tempo quando todos votam; chat é fechado', async () => {
  const act = active();
  const victim = act.find((c) => c !== impostor)!;
  for (const c of act) assert.ok((await c.emit('vote:cast', c === victim ? impostor.id : victim.id)).ok);
  const e = await host.until((s) => s.phase === 'elimination', 'eliminação');
  assert.equal(e.elimination!.playerId, victim.id);
  assert.equal(e.chat, null, 'chat encerrado com a votação');
  const p = await host.until((s) => s.phase === 'playing', 'playing após eliminação').catch((e) => { console.log('ESTADO:', host.state!.phase, host.state!.notice, host.state!.eliminationsCount, JSON.stringify(host.state!.result?.reason)); throw e; });
  assert.equal(p.eliminationsCount, 2);
  assert.ok(p.turn, 'turnos retomados após a votação');
});

await T.step('Votação: tempo esgotado sem votos → votação cancelada (não trava)', async () => {
  TIMING.voteMs = 500;
  const act = active();
  for (const c of act.slice(0, voteThreshold(act.length))) assert.ok((await c.emit('vote:request')).ok);
  await host.until((s) => s.phase === 'voting');
  assert.equal(host.state!.voting!.durationMs, 500);
  const s = await host.until((s) => s.phase === 'playing' && /ninguém votou/.test(s.notice ?? ''), 'cancelada', 3000);
  assert.equal(s.eliminationsCount, 2);
});

await T.step('Votação: tempo esgotado com votos parciais elimina o mais votado; impostor vence com 3 eliminações (inclui a por tempo)', async () => {
  TIMING.voteMs = 700;
  const act = active();
  for (const c of act.slice(0, voteThreshold(act.length))) assert.ok((await c.emit('vote:request')).ok);
  await host.until((s) => s.phase === 'voting');
  const crewLeft = act.filter((c) => c !== impostor);
  assert.ok((await crewLeft[0].emit('vote:cast', crewLeft[1].id)).ok); // apenas 1 voto
  const e = await host.until((s) => s.phase === 'elimination', 'eliminação por tempo', 3000);
  assert.equal(e.elimination!.playerId, crewLeft[1].id);
  assert.equal(e.elimination!.votes, 1);
  const end = await host.until((s) => s.phase === 'ended', 'fim');
  assert.equal(end.result!.winner, 'impostors');
  assert.match(end.result!.reason, /3 eliminações/);
  assert.deepEqual(end.result!.stats.eliminations.map((x) => x.reason).sort(), ['timeout', 'vote', 'vote']);
  assert.ok(end.result!.stats.wordsSent >= 6);
  close(players);
});

// ───────────────────────────── MODO LOCAL ─────────────────────────────
await T.step('Local: reações funcionam; empate por tempo → desempate de 30 s → sorteio no servidor', async () => {
  TIMING.voteMs = 600;
  TIMING.runoffMs = 500;
  const { players: ps, host: h } = await makeRoom(url, 4, 'local', { impostors: 1 });
  assert.equal((await h.emit('reaction:send', '👍')).ok, false, 'sem reações no lobby');
  await startMatch(ps);
  assert.equal(h.state!.turn, null);
  assert.ok((await ps[1].emit('reaction:send', '👀')).ok);
  await sleep(150);
  assert.ok(h.reactions.some((r) => r.emoji === '👀'), 'reação chega aos outros no modo local');
  for (const c of ps.slice(0, voteThreshold(4))) assert.ok((await c.emit('vote:request')).ok);
  await h.until((s) => s.phase === 'voting');
  const [a, b] = [ps[2], ps[3]];
  assert.ok((await a.emit('vote:cast', b.id)).ok);
  assert.ok((await b.emit('vote:cast', a.id)).ok);
  const r = await h.until((s) => s.phase === 'voting' && !!s.voting?.isRunoff, 'desempate', 3000);
  assert.equal(r.voting!.durationMs, 500);
  assert.deepEqual(new Set(r.voting!.candidates), new Set([a.id, b.id]));
  assert.equal(r.voting!.candidates.includes(ps[0].id), false, 'demais jogadores fora das opções');
  const e = await h.until((s) => s.phase === 'elimination', 'sorteio', 3000);
  assert.ok([a.id, b.id].includes(e.elimination!.playerId));
  assert.equal(e.elimination!.byLot, true);
  close(ps);
});

async function voteOut(ps: Client[], ref: Client, victim: Client) {
  await ref.until((s) => s.phase === 'playing', 'playing');
  const act = ps.filter((c) => isActive(c, ref));
  for (const c of act.slice(0, voteThreshold(act.length))) {
    const r = await c.emit('vote:request');
    assert.ok(r.ok, 'error' in r ? r.error : '');
  }
  await ref.until((s) => s.phase === 'voting');
  const other = act.find((c) => c !== victim)!;
  for (const c of act) assert.ok((await c.emit('vote:cast', c === victim ? other.id : victim.id)).ok);
  return ref.until((s) => (s.phase === 'playing' || s.phase === 'ended') && s.players.find((p) => p.id === victim.id)!.eliminated, 'eliminado');
}

for (const [imps, n, target] of [[2, 9, 4], [3, 10, 5]] as const) {
  await T.step(`Vitória: ${imps} impostores → vencem na ${target}ª eliminação (meta não diminui)`, async () => {
    TIMING.voteMs = 60_000;
    const { players: ps, host: h } = await makeRoom(url, n, 'local', { impostors: imps });
    const { impostors: imp, crew } = await startMatch(ps);
    assert.equal(h.state!.eliminationTarget, target);
    // elimina 1 impostor primeiro: a meta continua a mesma
    let s = await voteOut(ps, h, imp[0]);
    assert.equal(s.phase, 'playing');
    assert.equal(s.eliminationTarget, target, 'meta fixa pela quantidade inicial');
    for (let i = 0; i < target - 1; i++) {
      s = await voteOut(ps, h, crew[i]);
      if (i < target - 2) assert.equal(s.phase, 'playing', `após ${i + 2} eliminações ainda não acabou`);
    }
    const end = await h.until((s) => s.phase === 'ended');
    assert.equal(end.result!.winner, 'impostors');
    assert.equal(end.result!.stats.eliminations.length, target);
    close(ps);
  });
}

console.log(`\n✔ ${T.passed} cenários novos aprovados.`);
server.io.close();
server.http.close();
process.exit(0);
