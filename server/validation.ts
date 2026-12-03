import { AVATAR_COUNT, GAME_MODES, MAX_IMPOSTORS, MAX_PLAYERS, MIN_IMPOSTORS, MIN_PLAYERS, NAME_MAX, type GameMode } from '../shared/rules.js';
import { THEME_IDS } from '../shared/themes.js';
import type { Profile, RoomSettings } from '../shared/types.js';

export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  return name.length >= 1 ? name : null;
}

export function cleanProfile(raw: unknown): Profile | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const name = cleanName(r.name);
  const avatar = Number(r.avatar);
  if (!name || !Number.isInteger(avatar) || avatar < 0 || avatar >= AVATAR_COUNT) return null;
  return { name, avatar };
}

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/** Valida uma atualização parcial de configurações. Retorna erro em texto ou o patch limpo. */
export function cleanSettingsPatch(raw: unknown): Partial<RoomSettings> | string {
  if (!raw || typeof raw !== 'object') return 'Configuração inválida';
  const r = raw as Record<string, unknown>;
  const patch: Partial<RoomSettings> = {};
  if ('maxPlayers' in r) {
    if (!isInt(r.maxPlayers, MIN_PLAYERS, MAX_PLAYERS)) return `Jogadores: entre ${MIN_PLAYERS} e ${MAX_PLAYERS}`;
    patch.maxPlayers = r.maxPlayers;
  }
  if ('impostors' in r) {
    if (!isInt(r.impostors, MIN_IMPOSTORS, MAX_IMPOSTORS)) return `Impostores: entre ${MIN_IMPOSTORS} e ${MAX_IMPOSTORS}`;
    patch.impostors = r.impostors;
  }
  if ('themes' in r) {
    if (!Array.isArray(r.themes)) return 'Temas inválidos';
    const themes = [...new Set(r.themes.filter((t): t is string => typeof t === 'string' && THEME_IDS.includes(t)))];
    if (themes.length === 0) return 'Selecione pelo menos um tema';
    patch.themes = themes;
  }
  if ('impostorHint' in r) {
    if (typeof r.impostorHint !== 'boolean') return 'Opção de dica inválida';
    patch.impostorHint = r.impostorHint;
  }
  if ('mode' in r) {
    if (!isMode(r.mode)) return 'Modo de jogo inválido';
    patch.mode = r.mode;
  }
  return patch;
}

export const isMode = (v: unknown): v is GameMode => typeof v === 'string' && (GAME_MODES as readonly string[]).includes(v);

export const DEFAULT_SETTINGS: RoomSettings = {
  maxPlayers: 8,
  impostors: 1,
  themes: [...THEME_IDS],
  impostorHint: true,
  mode: 'local',
};
