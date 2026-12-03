import { createStore, storage, useStore } from '../lib/store';

export interface Settings {
  theme: 'dark' | 'light';
  /** trilha de suspense durante as partidas */
  music: boolean;
  /** volume da música (independente dos efeitos) */
  musicVolume: number;
  sfx: boolean;
  /** volume geral */
  volume: number;
  richAnimations: boolean;
  reducedMotion: boolean;
  largeText: boolean;
  highContrast: boolean;
  haptics: boolean;
}

const KEY = 'infiltra:settings';
const systemReducedMotion =
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const DEFAULTS: Settings = {
  theme: 'dark',
  music: true,
  musicVolume: 0.5,
  sfx: true,
  volume: 0.6,
  richAnimations: true,
  reducedMotion: systemReducedMotion,
  largeText: false,
  highContrast: false,
  haptics: true,
};

export const settingsStore = createStore<Settings>(storage.read(KEY, DEFAULTS));

export function updateSettings(patch: Partial<Settings>) {
  settingsStore.set((s) => {
    const next = { ...s, ...patch };
    storage.write(KEY, next);
    return next;
  });
}

export const useSettings = () => useStore(settingsStore);

/** Reflete as preferências no <html> para o CSS (tema, contraste, tamanho de texto). */
export function applySettingsToDocument(s: Settings) {
  const root = document.documentElement;
  root.dataset.theme = s.theme;
  root.dataset.contrast = s.highContrast ? 'high' : 'normal';
  root.dataset.text = s.largeText ? 'large' : 'normal';
  root.dataset.motion = s.reducedMotion ? 'reduced' : s.richAnimations ? 'rich' : 'simple';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', s.theme === 'dark' ? '#0b0618' : '#f4f1fb');
}

export function vibrate(pattern: number | number[]) {
  if (settingsStore.get().haptics && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      /* sem suporte */
    }
  }
}
