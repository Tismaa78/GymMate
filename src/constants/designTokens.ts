/**
 * Système de design éditorial athlétique — GymMate
 * Palette pierre chaude / charbon / brique piste d'athlétisme / vert forêt.
 */
export const Palette = {
  bg: '#F6F4EF',
  surface: '#FFFFFF',
  surfaceMuted: '#ECE8DF',
  surfaceSubtle: '#F1EEE7',
  border: '#DDD7CB',
  borderStrong: '#C5BEB0',

  ink: '#171614',
  inkSecondary: '#4F4B44',
  inkMuted: '#7B756A',

  accent: '#D94E1F',
  accentDark: '#B83E15',
  accentSoft: '#FDEEE8',
  accentBorder: '#F5C4B3',

  forest: '#1F6B48',
  forestSoft: '#E6F3EC',
  forestBorder: '#B7DFC9',

  amber: '#9A5B0C',
  amberSoft: '#FBF2E1',
  amberBorder: '#EBD1A0',

  crimson: '#B8292F',
  crimsonSoft: '#FBECEC',
  crimsonBorder: '#EEBFC1',

  white: '#FFFFFF',
} as const;

export const Radius = {
  xs: 4,
  sm: 6,
  md: 10,
  lg: 14,
  pill: 999,
} as const;

export const AvatarPalette = [
  '#252320', // Charbon
  '#C84B24', // Brique
  '#1F6B48', // Forêt
  '#2B4C65', // Ardoise marine
  '#9A5B0C', // Ocre
  '#6B344D', // Prune
] as const;
