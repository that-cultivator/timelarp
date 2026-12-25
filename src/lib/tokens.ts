/**
 * Central design tokens. CSS variables mirror these values in src/index.css.
 * Use these when a colour is required outside Tailwind (Canvas, Recharts, share cards).
 * Palette: TimeLarp Identity Board v2.1 — cream, ink, vermilion, teal.
 */
export const colors = {
  ink: '#181412',
  inkSoft: '#5B403B',
  muted: '#8A7773',
  paper: '#FFFBF5',
  surface: '#FFFDFA',
  surface2: '#F6ECE8',
  line: '#EAE0DD',
  lineStrong: '#E4BEB6',
  clay: '#B51D04',
  clayDark: '#8E1703',
  claySoft: '#F9DDD8',
  moss: '#0F766E',
  mossDark: '#006A63',
  mossSoft: '#D2F2EE',
  butter: '#E0A12A',
  butterSoft: '#FAEDD2',
  sky: '#4A7C8C',
  skySoft: '#DCEBF0',
  plum: '#8B5A73',
  plumSoft: '#F1E2EA',
  danger: '#8E1703',
  dangerSoft: '#F9DDD8',
  success: '#0F766E',
  successSoft: '#D2F2EE',
  cream: '#FFFBF5',
  white: '#FFFFFF',
  /** HUD accent used on exported frames. */
  hudAmber: '#F5A524',
  tealSoft: '#99EFE5',
  darkGround: '#161311',
} as const;

export const chartPalette = [
  colors.moss,
  colors.clay,
  colors.butter,
  colors.sky,
  colors.plum,
  '#5B7F5A',
  '#B48A62',
  '#3F6F7E',
  '#C9674F',
  '#6C5B7B',
  '#8F8265',
  '#3F7E72',
];

export const fontFamilies = {
  /** UI + body: Inter / X-style neo-grotesque. */
  sans: '"Inter Variable", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  /** Display / headings: Unbounded. */
  display: '"Unbounded Variable", Unbounded, "Inter Variable", Inter, ui-sans-serif, sans-serif',
  /** Legacy alias — editorial headings now use the display face. */
  serif: '"Unbounded Variable", Unbounded, "Inter Variable", Inter, ui-sans-serif, sans-serif',
  /** HUD / timers / labels: Spline Sans Mono. */
  mono: '"Spline Sans Mono", ui-monospace, SFMono-Regular, monospace',
} as const;
