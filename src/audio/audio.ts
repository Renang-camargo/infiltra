import { settingsStore } from '../settings/settings';

/**
 * Áudio 100% sintetizado com Web Audio (sem arquivos e sem direitos autorais de terceiros):
 * trilha original de suspense para as partidas + efeitos sonoros curtos.
 *
 * Barramentos: efeitos → master;  música → musicBus → master.
 * master = volume geral; musicBus = volume da música (separado).
 */
type Sfx = 'click' | 'join' | 'shuffle' | 'reveal' | 'impostor' | 'vote' | 'alarm' | 'eliminate' | 'win' | 'lose' | 'error' | 'turn' | 'tick' | 'message';
export type MusicMode = 'off' | 'match' | 'voting' | 'victory';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let musicFilter: BiquadFilterNode | null = null;

function ensure(): AudioContext | null {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    musicFilter = ctx.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 1400;
    musicFilter.connect(musicBus).connect(master);
    applyVolume();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function applyVolume() {
  if (master && ctx) master.gain.setTargetAtTime(settingsStore.get().volume, ctx.currentTime, 0.05);
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.2, slideTo?: number, dest?: AudioNode) {
  const c = ctx!;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + Math.min(0.015, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(dest ?? master!);
  o.start(start);
  o.stop(start + dur + 0.05);
}

function noise(start: number, dur: number, gain = 0.15, freq = 1200, dest?: AudioNode) {
  const c = ctx!;
  const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(filter).connect(g).connect(dest ?? master!);
  src.start(start);
}

export function playSfx(name: Sfx) {
  if (!settingsStore.get().sfx) return;
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + 0.01;
  switch (name) {
    case 'click':
      tone(660, t, 0.07, 'triangle', 0.08);
      break;
    case 'join':
      tone(523, t, 0.12, 'triangle', 0.1);
      tone(784, t + 0.08, 0.16, 'triangle', 0.1);
      break;
    case 'shuffle':
      for (let i = 0; i < 8; i++) noise(t + i * 0.09, 0.06, 0.08, 2500 + i * 200);
      break;
    case 'reveal':
      tone(392, t, 0.5, 'sine', 0.15);
      tone(587, t + 0.12, 0.6, 'sine', 0.12);
      tone(784, t + 0.24, 0.8, 'sine', 0.1);
      break;
    case 'impostor':
      tone(110, t, 0.9, 'sawtooth', 0.12, 82);
      tone(116, t, 0.9, 'sawtooth', 0.08, 87);
      noise(t, 0.4, 0.1, 400);
      break;
    case 'vote':
      tone(880, t, 0.08, 'square', 0.05);
      tone(1320, t + 0.06, 0.12, 'square', 0.04);
      break;
    case 'alarm':
      for (let i = 0; i < 3; i++) tone(740, t + i * 0.22, 0.16, 'square', 0.06, 520);
      break;
    case 'eliminate':
      tone(330, t, 0.6, 'sawtooth', 0.1, 70);
      noise(t + 0.4, 0.5, 0.15, 300);
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.11, 0.4, 'triangle', 0.12));
      break;
    case 'lose':
      [392, 349, 311, 262].forEach((f, i) => tone(f, t + i * 0.16, 0.45, 'triangle', 0.1));
      break;
    case 'error':
      tone(200, t, 0.18, 'square', 0.06, 150);
      break;
    case 'turn':
      tone(587, t, 0.12, 'triangle', 0.1);
      tone(880, t + 0.1, 0.22, 'triangle', 0.1);
      break;
    case 'tick':
      tone(1200, t, 0.04, 'square', 0.035);
      break;
    case 'message':
      tone(988, t, 0.06, 'sine', 0.06);
      break;
  }
}

// ───────────────────────── Trilha de suspense ─────────────────────────

/**
 * Composição procedural original: drone grave em Lá menor, "batimento cardíaco"
 * e notas esparsas de investigação. Na votação o andamento acelera, o filtro abre
 * e entram um tremolo agudo e um tique-taque — intensificação sutil.
 */
let mode: MusicMode = 'off';
let playing: 'match' | 'voting' | null = null;
let scheduler: number | null = null;
let beat = 0;
let droneNodes: AudioScheduledSourceNode[] = [];
let tremolo: { osc: OscillatorNode; gain: GainNode } | null = null;

const SCALE_MATCH = [220, 261.6, 293.7, 329.6, 392, 440, 523.3];
const SCALE_VOTE = [220, 233.1, 261.6, 311.1, 329.6, 440, 466.2];

function startDrone() {
  const c = ctx!;
  const make = (freq: number, detune: number, gain: number) => {
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = freq;
    o.detune.value = detune;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 260;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain).connect(f.frequency);
    const g = c.createGain();
    g.gain.value = gain;
    o.connect(f).connect(g).connect(musicFilter!);
    o.start();
    lfo.start();
    droneNodes.push(o, lfo);
  };
  make(55, -6, 0.05);
  make(82.4, 5, 0.035);
}

function startTremolo() {
  if (tremolo || !ctx) return;
  const c = ctx;
  const osc = c.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = 880;
  const amp = c.createGain();
  amp.gain.value = 0;
  const lfo = c.createOscillator();
  lfo.frequency.value = 7;
  const depth = c.createGain();
  depth.gain.value = 0.012;
  lfo.connect(depth).connect(amp.gain);
  osc.connect(amp).connect(musicFilter!);
  osc.start();
  lfo.start();
  droneNodes.push(lfo);
  tremolo = { osc, gain: amp };
}

function stopTremolo() {
  if (!tremolo || !ctx) return;
  const t = tremolo;
  tremolo = null;
  t.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
  window.setTimeout(() => t.osc.stop(), 1500);
}

function tickMusic() {
  if (!ctx || !playing) return;
  const t = ctx.currentTime + 0.05;
  const voting = playing === 'voting';
  const bus = musicFilter!;
  // batimento "tum-tum"
  if (beat % 2 === 0) {
    tone(58, t, 0.22, 'sine', voting ? 0.2 : 0.14, 42, bus);
    tone(58, t + 0.22, 0.2, 'sine', voting ? 0.14 : 0.09, 44, bus);
  }
  // tique-taque na votação
  if (voting) noise(t, 0.03, 0.035, 6000, bus);
  // notas de investigação
  const scale = voting ? SCALE_VOTE : SCALE_MATCH;
  if (beat % (voting ? 2 : 3) === 0 && Math.random() < (voting ? 0.8 : 0.6)) {
    const f = scale[Math.floor(Math.random() * scale.length)];
    tone(f, t, voting ? 1.4 : 2.6, voting ? 'triangle' : 'sine', voting ? 0.045 : 0.05, undefined, bus);
  }
  beat++;
}

function startLoop(kind: 'match' | 'voting') {
  const c = ensure();
  if (!c || !musicBus || !musicFilter) return;
  if (!playing) {
    startDrone();
    musicBus.gain.setTargetAtTime(settingsStore.get().musicVolume * 0.9, c.currentTime, 1.5);
  }
  playing = kind;
  if (scheduler !== null) window.clearInterval(scheduler);
  scheduler = window.setInterval(tickMusic, kind === 'voting' ? 520 : 840);
  musicFilter.frequency.setTargetAtTime(kind === 'voting' ? 2600 : 1400, c.currentTime, 0.8);
  if (kind === 'voting') {
    startTremolo();
    tremolo?.gain.gain.setTargetAtTime(0.02, c.currentTime, 1);
  } else stopTremolo();
}

function stopLoop(fade = 0.6) {
  if (scheduler !== null) window.clearInterval(scheduler);
  scheduler = null;
  playing = null;
  stopTremolo();
  if (ctx && musicBus) musicBus.gain.setTargetAtTime(0, ctx.currentTime, fade);
  const nodes = droneNodes;
  droneNodes = [];
  window.setTimeout(() => nodes.forEach((n) => { try { n.stop(); } catch { /* já parado */ } }), fade * 4000);
}

/** Pequena fanfarra de vitória no lugar da trilha de suspense. */
function playVictory() {
  const c = ensure();
  if (!c || !musicBus || !musicFilter) return;
  stopLoop(0.3);
  window.setTimeout(() => {
    if (!ctx || !musicBus || !musicFilter) return;
    const t = ctx.currentTime + 0.05;
    musicFilter.frequency.setTargetAtTime(4000, t, 0.1);
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setValueAtTime(settingsStore.get().musicVolume * 0.9, t);
    const notes = [261.6, 329.6, 392, 523.3, 392, 523.3, 659.3];
    notes.forEach((f, i) => tone(f, t + i * 0.16, 0.5, 'triangle', 0.09, undefined, musicFilter!));
    [261.6, 329.6, 392, 523.3].forEach((f) => tone(f, t + notes.length * 0.16, 2.2, 'sine', 0.06, undefined, musicFilter!));
    musicBus.gain.setTargetAtTime(0, t + notes.length * 0.16 + 2, 0.6);
  }, 900);
}

function applyMusic() {
  const s = settingsStore.get();
  if (!ctx) return; // ainda sem gesto do usuário: aplica no primeiro toque
  if (!s.music || mode === 'off') {
    if (playing) stopLoop();
    return;
  }
  if (mode === 'victory') {
    if (playing) playVictory();
    return;
  }
  if (playing !== mode) startLoop(mode);
}

/** Define o momento da partida; a trilha só toca se a música estiver ativada. */
export function setMusicMode(next: MusicMode) {
  if (next === mode) return;
  mode = next;
  applyMusic();
}

/** Navegadores só liberam áudio após um gesto do usuário. */
export function initAudio() {
  const unlock = () => {
    ensure();
    applyMusic();
  };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
  let prev = settingsStore.get();
  settingsStore.subscribe(() => {
    const s = settingsStore.get();
    if (s.volume !== prev.volume) applyVolume();
    if (s.musicVolume !== prev.musicVolume && ctx && musicBus && playing) {
      musicBus.gain.setTargetAtTime(s.musicVolume * 0.9, ctx.currentTime, 0.1);
    }
    if (s.music !== prev.music) {
      if (s.music) ensure();
      applyMusic();
    }
    prev = s;
  });
}
