export type Hair = 'none' | 'short' | 'spiky' | 'long' | 'bun' | 'mohawk' | 'curly' | 'bob' | 'slick';
export type Hat =
  | 'none' | 'fedora' | 'beanie' | 'hood' | 'tophat' | 'cap' | 'crown' | 'headphones'
  | 'beret' | 'witch' | 'helmet' | 'bandana' | 'antenna' | 'chef' | 'safari';
export type Eyes = 'dot' | 'narrow' | 'wide' | 'sleepy' | 'wink' | 'angry' | 'glow' | 'hollow';
export type Mouth = 'smile' | 'smirk' | 'o' | 'flat' | 'grin' | 'frown' | 'fangs';
export type Extra =
  | 'none' | 'glasses' | 'shades' | 'monocle' | 'mask' | 'mustache' | 'beard'
  | 'scar' | 'freckles' | 'eyepatch' | 'blush' | 'bolts';

export interface Character {
  name: string;
  bg: [string, string];
  skin: string;
  hair: Hair;
  hairColor: string;
  hat: Hat;
  hatColor: string;
  eyes: Eyes;
  eyeColor?: string;
  mouth: Mouth;
  extras: Extra[];
  outfit: string;
}

/** 24 personagens com identidade visual consistente (mesma construção, traços distintos). */
export const CHARACTERS: Character[] = [
  { name: 'Detetive', bg: ['#4c1d95', '#1e1b4b'], skin: '#e8b796', hair: 'short', hairColor: '#3b2416', hat: 'fedora', hatColor: '#6b4f3a', eyes: 'narrow', mouth: 'smirk', extras: [], outfit: '#8b6b4a' },
  { name: 'Corvo', bg: ['#1f2937', '#0b0618'], skin: '#d9cfe8', hair: 'none', hairColor: '#111', hat: 'hood', hatColor: '#151021', eyes: 'glow', eyeColor: '#ff4d6d', mouth: 'flat', extras: [], outfit: '#151021' },
  { name: 'Duquesa', bg: ['#be185d', '#4c1d95'], skin: '#f5d0b5', hair: 'bob', hairColor: '#7c3aed', hat: 'crown', hatColor: '#facc15', eyes: 'wink', mouth: 'smile', extras: ['blush'], outfit: '#6d28d9' },
  { name: 'Agente', bg: ['#0f172a', '#334155'], skin: '#a86b4a', hair: 'short', hairColor: '#111', hat: 'none', hatColor: '#000', eyes: 'dot', mouth: 'flat', extras: ['shades'], outfit: '#111827' },
  { name: 'Ilusionista', bg: ['#581c87', '#0f172a'], skin: '#f1c6a8', hair: 'slick', hairColor: '#1f1308', hat: 'tophat', hatColor: '#111', eyes: 'dot', mouth: 'smile', extras: ['monocle', 'mustache'], outfit: '#7f1d1d' },
  { name: 'Hacker', bg: ['#064e3b', '#0b0618'], skin: '#c98e6a', hair: 'none', hairColor: '#000', hat: 'hood', hatColor: '#14532d', eyes: 'dot', mouth: 'grin', extras: ['glasses'], outfit: '#14532d' },
  { name: 'Capitã', bg: ['#0369a1', '#1e1b4b'], skin: '#f5d0b5', hair: 'long', hairColor: '#c2410c', hat: 'cap', hatColor: '#1d4ed8', eyes: 'dot', mouth: 'smile', extras: ['freckles'], outfit: '#1e3a8a' },
  { name: 'Feiticeira', bg: ['#4d7c0f', '#1a2e05'], skin: '#9be3c9', hair: 'long', hairColor: '#0f0a1a', hat: 'witch', hatColor: '#2e1065', eyes: 'narrow', eyeColor: '#16a34a', mouth: 'smirk', extras: [], outfit: '#2e1065' },
  { name: 'Astronauta', bg: ['#1e3a8a', '#020617'], skin: '#e8b796', hair: 'short', hairColor: '#a16207', hat: 'helmet', hatColor: '#e2e8f0', eyes: 'wide', mouth: 'o', extras: [], outfit: '#e2e8f0' },
  { name: 'Corsária', bg: ['#7f1d1d', '#1c1917'], skin: '#c98e6a', hair: 'long', hairColor: '#1c1917', hat: 'bandana', hatColor: '#dc2626', eyes: 'dot', mouth: 'grin', extras: ['eyepatch'], outfit: '#292524' },
  { name: 'Monarca', bg: ['#a16207', '#422006'], skin: '#e8b796', hair: 'short', hairColor: '#f8fafc', hat: 'crown', hatColor: '#fbbf24', eyes: 'sleepy', mouth: 'flat', extras: ['beard'], outfit: '#7f1d1d' },
  { name: 'Artista', bg: ['#db2777', '#7c2d12'], skin: '#f5d0b5', hair: 'bun', hairColor: '#92400e', hat: 'beret', hatColor: '#be123c', eyes: 'wide', mouth: 'smile', extras: ['blush'], outfit: '#f59e0b' },
  { name: 'Cientista', bg: ['#0e7490', '#164e63'], skin: '#f1c6a8', hair: 'curly', hairColor: '#e5e7eb', hat: 'none', hatColor: '#000', eyes: 'dot', mouth: 'o', extras: ['glasses'], outfit: '#f8fafc' },
  { name: 'Ninja', bg: ['#111827', '#3f0d1d'], skin: '#a86b4a', hair: 'none', hairColor: '#000', hat: 'hood', hatColor: '#0f0f14', eyes: 'angry', mouth: 'flat', extras: ['mask'], outfit: '#0f0f14' },
  { name: 'Rockeira', bg: ['#9d174d', '#18181b'], skin: '#f5d0b5', hair: 'mohawk', hairColor: '#ec4899', hat: 'none', hatColor: '#000', eyes: 'angry', mouth: 'smirk', extras: ['scar'], outfit: '#18181b' },
  { name: 'Robô', bg: ['#155e75', '#0f172a'], skin: '#cbd5e1', hair: 'none', hairColor: '#000', hat: 'antenna', hatColor: '#f43f5e', eyes: 'glow', eyeColor: '#22d3ee', mouth: 'flat', extras: ['bolts'], outfit: '#64748b' },
  { name: 'Visitante', bg: ['#6d28d9', '#0b0618'], skin: '#b9a7ff', hair: 'none', hairColor: '#000', hat: 'antenna', hatColor: '#a3e635', eyes: 'hollow', mouth: 'smile', extras: [], outfit: '#4c1d95' },
  { name: 'Espiã', bg: ['#3f3f46', '#0b0618'], skin: '#e8b796', hair: 'long', hairColor: '#fcd34d', hat: 'beret', hatColor: '#111', eyes: 'dot', mouth: 'smirk', extras: ['mask'], outfit: '#111' },
  { name: 'DJ', bg: ['#0891b2', '#581c87'], skin: '#7a4b32', hair: 'spiky', hairColor: '#38bdf8', hat: 'headphones', hatColor: '#f472b6', eyes: 'sleepy', mouth: 'grin', extras: [], outfit: '#312e81' },
  { name: 'Conde', bg: ['#450a0a', '#0b0618'], skin: '#e2e0ea', hair: 'slick', hairColor: '#0b0618', hat: 'none', hatColor: '#000', eyes: 'angry', eyeColor: '#b91c1c', mouth: 'fangs', extras: [], outfit: '#0b0618' },
  { name: 'Assombração', bg: ['#334155', '#0b0618'], skin: '#f1f5ff', hair: 'none', hairColor: '#000', hat: 'none', hatColor: '#000', eyes: 'hollow', mouth: 'o', extras: ['blush'], outfit: '#f1f5ff' },
  { name: 'Exploradora', bg: ['#65a30d', '#3f2a14'], skin: '#a86b4a', hair: 'bob', hairColor: '#2b1a0e', hat: 'safari', hatColor: '#d6b77d', eyes: 'dot', mouth: 'smile', extras: ['freckles'], outfit: '#a3803f' },
  { name: 'Chef', bg: ['#ea580c', '#7c2d12'], skin: '#f1c6a8', hair: 'short', hairColor: '#57534e', hat: 'chef', hatColor: '#ffffff', eyes: 'sleepy', mouth: 'smile', extras: ['mustache'], outfit: '#ffffff' },
  { name: 'Mascarado', bg: ['#7c3aed', '#1e1b4b'], skin: '#5a3524', hair: 'curly', hairColor: '#0b0618', hat: 'none', hatColor: '#000', eyes: 'narrow', mouth: 'smirk', extras: ['mask'], outfit: '#4c1d95' },
];
