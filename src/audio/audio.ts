import { settingsStore } from '../settings/settings';

/**
 * Áudio 100% sintetizado com Web Audio (sem arquivos para baixar):
 * trilha ambiente de suspense + efeitos sonoros curtos.
 */
type Sfx = 'click' | 'join' | 'shuffle' | 'reveal' | 'impostor' | 'vote' | 'alarm' | 'eliminate' | 'win' | 'lose' | 'error';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicGain: GainNode | null = null;
let musicTimer: number | null = null;
let musicNodes: AudioScheduledSourceNode[] = [];

function ensure(): AudioContext | null {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0;
    musicGain.connect(master);
    applyVolume();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function applyVolume() {
  if (master && ctx) master.gain.setTargetAtTime(settingsStore.get().volume, ctx.currentTime, 0.05);
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.2, slideTo?: number) {
  const c = ctx!;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(master!);
  o.start(start);
  o.stop(start + dur + 0.05);
}

function noise(start: number, dur: number, gain = 0.15, freq = 1200) {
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
  src.connect(filter).connect(g).connect(master!);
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
  }
}

/** Trilha ambiente: drone grave + notas espaçadas de uma escala menor. */
function startMusic() {
  const c = ensure();
  if (!c || !musicGain || musicTimer !== null) return;
  const drone = (freq: number, detune: number) => {
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = freq;
    o.detune.value = detune;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 320;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain).connect(f.frequency);
    const g = c.createGain();
    g.gain.value = 0.05;
    o.connect(f).connect(g).connect(musicGain!);
    o.start();
    lfo.start();
    musicNodes.push(o, lfo);
  };
  drone(55, -6);
  drone(82.4, 5);
  const scale = [220, 261.6, 293.7, 329.6, 392, 440, 523.3];
  const tick = () => {
    if (!ctx || !musicGain) return;
    const t = ctx.currentTime;
    const f = scale[Math.floor(Math.random() * scale.length)];
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
    o.connect(g).connect(musicGain);
    o.start(t);
    o.stop(t + 3.4);
  };
  musicTimer = window.setInterval(tick, 2400);
  musicGain.gain.setTargetAtTime(1, c.currentTime, 1.2);
}

function stopMusic() {
  if (musicTimer !== null) window.clearInterval(musicTimer);
  musicTimer = null;
  if (ctx && musicGain) musicGain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
  const nodes = musicNodes;
  musicNodes = [];
  window.setTimeout(() => nodes.forEach((n) => n.stop()), 1200);
}

function syncMusic() {
  if (settingsStore.get().music && ctx) startMusic();
  else stopMusic();
}

/** Navegadores só liberam áudio após um gesto do usuário. */
export function initAudio() {
  const unlock = () => {
    ensure();
    syncMusic();
  };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
  let prev = settingsStore.get();
  settingsStore.subscribe(() => {
    const s = settingsStore.get();
    if (s.volume !== prev.volume) applyVolume();
    if (s.music !== prev.music) {
      if (s.music) ensure();
      syncMusic();
    }
    prev = s;
  });
}
