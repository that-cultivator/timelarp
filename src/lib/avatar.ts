import { colors } from './tokens';
import { initials } from './utils';

const AVATAR_PALETTES = [
  { bg: '#E8CDBF', fg: '#1B1A17' },
  { bg: '#D9E6D5', fg: '#1B1A17' },
  { bg: '#D7E3ED', fg: '#1B1A17' },
  { bg: '#F4E3C1', fg: '#1B1A17' },
  { bg: '#EBD7DC', fg: '#1B1A17' },
  { bg: '#E3DCEF', fg: '#1B1A17' },
];

/** A local, dependency-free fallback avatar for freshly registered accounts. */
export function makeInitialsAvatar(name: string, index = 0): string {
  const palette = AVATAR_PALETTES[index % AVATAR_PALETTES.length];
  const letters = initials(name || 'Student') || 'S';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
    <rect width="160" height="160" rx="80" fill="${palette.bg}"/>
    <circle cx="128" cy="34" r="34" fill="${colors.clay}" opacity="0.22"/>
    <circle cx="24" cy="140" r="46" fill="${palette.fg}" opacity="0.06"/>
    <text x="80" y="83" text-anchor="middle" dominant-baseline="central" font-family="'Unbounded Variable', Unbounded, sans-serif" font-size="64" font-style="italic" fill="${palette.fg}">${letters}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
