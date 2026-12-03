/** Testes unitários das regras novas: validação de palavras, moderação do chat, vitória e votação. */
import assert from 'node:assert/strict';
import { eliminationTarget, voteThreshold } from '../shared/rules.js';
import { moderate } from '../server/game/moderation.js';
import { checkWinner } from '../server/game/victory.js';
import { decide } from '../server/game/voting.js';
import { checkTurnWord } from '../server/game/words-check.js';
import { makeStep } from './harness.js';

const T = makeStep();
console.log('Testes de regras (unitários)');

await T.step('Palavras do modo online: aceita palavras simples', async () => {
  for (const w of ['Mamífero', 'Austrália', 'bico', 'AQUÁTICO', 'arco-íris', 'Ok', 'Strogonoff', 'pé']) {
    assert.ok('word' in checkTurnWord(w, { used: [] }), w);
  }
});

await T.step('Palavras do modo online: recusa frases, números, aleatórias e a palavra secreta', async () => {
  const bad = ['duas palavras', '123', '42', 'abc1', 'xkcdq', 'qwrtzp', 'aaaaa', 'kkkkkk', '!!!', '', 'a', 'olá!', 'https://x.com'];
  for (const w of bad) assert.ok('error' in checkTurnWord(w, { used: [] }), `deveria recusar: "${w}"`);
  assert.ok('error' in checkTurnWord('ornitorrinco', { secret: 'Ornitorrinco', used: [] }));
  assert.ok('error' in checkTurnWord('ORNITÓRRINCO', { secret: 'Ornitorrinco', used: [] }), 'ignora maiúsculas e acentos');
  assert.ok('error' in checkTurnWord('Ronaldo', { secret: 'Cristiano Ronaldo', used: [] }), 'parte do nome composto');
  assert.ok('error' in checkTurnWord('PEKKA', { secret: 'P.E.K.K.A', used: [] }));
  assert.ok('word' in checkTurnWord('Austrália', { secret: 'Ornitorrinco', used: [] }));
});

await T.step('Palavras do modo online: recusa repetidas (sem diferenciar acento/maiúscula)', async () => {
  assert.ok('error' in checkTurnWord('australia', { used: ['Austrália'] }));
  assert.ok('word' in checkTurnWord('Oceania', { used: ['Austrália'] }));
});

await T.step('Moderação: bloqueia ofensas, variações e ameaças', async () => {
  const bad = [
    'seu idiota', 'que porra é essa', 'p0rr4', 'PORRAAAA', 'p o r r a', 'p.o.r.r.a', 'c*ralho', 'caralhooo', 'vai se foder',
    'vtnc', 'fdp', 'filho da puta', 'vou te matar', 'te mato', 'vai se matar', 'seu arrombado', 'imbecil!!', 'merda', 'f0d4-s3',
  ];
  for (const m of bad) assert.equal(moderate(m).ok, false, `deveria bloquear: "${m}"`);
});

await T.step('Moderação: não censura conversa normal sobre a partida', async () => {
  const ok = [
    'acho que o impostor é o João', 'ele falou computador, suspeito', 'votei no pica-pau kkk', 'a palavra era piranha?',
    'passei pelo viaduto', 'o porão estava escuro', 'mata a charada aí', 'eu matei a pergunta', 'que absurdo, confia',
    'cornetada do Cafu', 'Disputa', 'isso é uma fusão', 'vamos votar logo', 'confio no Pedro 👀',
  ];
  for (const m of ok) assert.equal(moderate(m).ok, true, `não deveria bloquear: "${m}"`);
});

await T.step('Vitória: meta de eliminações por impostores iniciais (1→3, 2→4, 3→5)', async () => {
  assert.deepEqual([1, 2, 3].map(eliminationTarget), [3, 4, 5]);
  // 1 impostor
  assert.equal(checkWinner({ impostorsAlive: 1, crewAlive: 5, initialImpostors: 1, eliminations: 2 }), null);
  assert.equal(checkWinner({ impostorsAlive: 1, crewAlive: 4, initialImpostors: 1, eliminations: 3 }), 'impostors');
  // 2 impostores: um eliminado não reduz a meta
  assert.equal(checkWinner({ impostorsAlive: 1, crewAlive: 4, initialImpostors: 2, eliminations: 3 }), null);
  assert.equal(checkWinner({ impostorsAlive: 1, crewAlive: 3, initialImpostors: 2, eliminations: 4 }), 'impostors');
  // 3 impostores
  assert.equal(checkWinner({ impostorsAlive: 3, crewAlive: 5, initialImpostors: 3, eliminations: 4 }), null);
  assert.equal(checkWinner({ impostorsAlive: 2, crewAlive: 5, initialImpostors: 3, eliminations: 5 }), 'impostors');
  // comuns vencem quando todos os impostores saem, mesmo no limite da meta
  assert.equal(checkWinner({ impostorsAlive: 0, crewAlive: 5, initialImpostors: 3, eliminations: 3 }), 'crew');
  assert.equal(checkWinner({ impostorsAlive: 0, crewAlive: 2, initialImpostors: 1, eliminations: 3 }), 'crew');
  // a regra antiga (igualar os comuns) não encerra mais a partida
  assert.equal(checkWinner({ impostorsAlive: 1, crewAlive: 1, initialImpostors: 1, eliminations: 1 }), null);
});

await T.step('Votação: maioria, desempate, sorteio e cancelamento', async () => {
  const lot = (ids: string[]) => ids[0];
  const v = (pairs: [string, string][]) => new Map(pairs);
  assert.deepEqual(decide(v([['a', 'x'], ['b', 'x'], ['c', 'y']]), ['x', 'y', 'z'], false, lot), { kind: 'eliminate', playerId: 'x', votes: 2, byLot: false });
  assert.deepEqual(decide(v([['a', 'x'], ['b', 'y']]), ['x', 'y', 'z'], false, lot), { kind: 'runoff', candidates: ['x', 'y'] });
  assert.deepEqual(decide(v([['a', 'x'], ['b', 'y']]), ['x', 'y'], true, lot), { kind: 'eliminate', playerId: 'x', votes: 1, byLot: true });
  assert.deepEqual(decide(v([]), ['x', 'y'], false, lot), { kind: 'cancel' });
  assert.equal(decide(v([]), ['x', 'y'], true, lot).kind, 'eliminate', 'desempate nunca trava');
  assert.equal(voteThreshold(16), 12);
});

console.log(`\n✔ ${T.passed} grupos de regras aprovados.`);
process.exit(0);
