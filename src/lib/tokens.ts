/**
 * Central design tokens. CSS variables mirror these values in src/index.css.
 * Use these when a colour is required outside Tailwind (Canvas, Recharts, share cards).
 */
export const colors = {
  ink: '#1B1A17',
  inkSoft: '#57534A',
  muted: '#8A857A',
  paper: '#F6F2E9',
  surface: '#FFFDF8',
  surface2: '#EFEAE0',
  line: '#E1DACB',
  lineStrong: '#CEC6B4',
  clay: '#E05A38',
  clayDark: '#C44829',
  claySoft: '#F7DED5',
  moss: '#2D5743',
  mossDark: '#224433',
  mossSoft: '#DCE8DF',
  butter: '#D9A441',
  butterSoft: '#F8ECCB',
  sky: '#6F93A8',
  skySoft: '#DCE9F0',
  plum: '#8E6577',
  plumSoft: '#EFE0E6',
  danger: '#B9472F',
  dangerSoft: '#F8E0D9',
  success: '#2F7A55',
  successSoft: '#DDECE3',
  cream: '#FFFDF8',
  white: '#FFFFFF',
} as const;

export const chartPalette = [
  colors.moss,
  colors.clay,
  colors.butter,
  colors.sky,
  colors.plum,
  '#7E8E5A',
  '#B4A284',
  '#4E6B7A',
  '#C9785F',
  '#6C5B7B',
  '#9A8A6A',
  '#4F7C6B',
];

export const fontFamilies = {
  sans: '"Manrope Variable", Manrope, ui-sans-serif, system-ui, sans-serif',
  serif: '"Instrument Serif", Georgia, serif',
  mono: '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace',
} as const;
