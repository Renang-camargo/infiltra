/** Temas disponíveis. As palavras ficam somente no servidor (server/words). */
export const THEMES = [
  { id: 'futebol', name: 'Futebol', icon: '⚽' },
  { id: 'objetos', name: 'Objetos', icon: '🧭' },
  { id: 'alimentos', name: 'Alimentos', icon: '🥐' },
  { id: 'clash', name: 'Clash Royale', icon: '👑' },
  { id: 'animais', name: 'Animais', icon: '🦦' },
  { id: 'profissoes', name: 'Profissões', icon: '🧑‍🚀' },
  { id: 'filmes', name: 'Filmes e séries', icon: '🎬' },
  { id: 'tecnologia', name: 'Tecnologia', icon: '🛰️' },
  { id: 'lugares', name: 'Lugares', icon: '🗺️' },
  { id: 'transportes', name: 'Transportes', icon: '🚡' },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];
export const THEME_IDS: readonly string[] = THEMES.map((t) => t.id);
export const themeName = (id: string) => THEMES.find((t) => t.id === id)?.name ?? id;
