import { AVATAR_COUNT, NAME_MAX } from '../../shared/rules';
import type { Profile } from '../../shared/types';
import { createStore, storage, useStore } from '../lib/store';

const KEY = 'infiltra:profile';
const CODENAMES = ['Sombra', 'Eclipse', 'Neblina', 'Corvo', 'Enigma', 'Faísca', 'Vulto', 'Cometa', 'Agente', 'Raposa'];

function randomProfile(): Profile {
  const name = `${CODENAMES[Math.floor(Math.random() * CODENAMES.length)]} ${Math.floor(10 + Math.random() * 90)}`;
  return { name, avatar: Math.floor(Math.random() * AVATAR_COUNT) };
}

function load(): Profile & { created: boolean } {
  const fallback = { ...randomProfile(), created: false };
  const p = storage.read(KEY, fallback);
  if (typeof p.name !== 'string' || !p.name.trim()) p.name = fallback.name;
  if (!Number.isInteger(p.avatar) || p.avatar < 0 || p.avatar >= AVATAR_COUNT) p.avatar = fallback.avatar;
  p.name = p.name.slice(0, NAME_MAX);
  if (!p.created) storage.write(KEY, { ...p, created: true });
  return p;
}

export const profileStore = createStore(load());

export function saveProfile(next: Profile) {
  const value = { name: next.name.trim().slice(0, NAME_MAX), avatar: next.avatar, created: true };
  profileStore.set(value);
  storage.write(KEY, value);
}

export const useProfile = () => useStore(profileStore);
export const currentProfile = (): Profile => {
  const { name, avatar } = profileStore.get();
  return { name, avatar };
};
