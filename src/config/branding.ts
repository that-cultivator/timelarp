/**
 * TimeLarp brand system — Identity Board v2.1 + Product Plan positioning.
 *
 * Official assets live in /public/brand. Every surface reads its name, logo,
 * palette-adjacent copy and watermark strings from here so the brand can be
 * updated in one place.
 */
export const branding = {
  name: 'TimeLarp',
  wordmark: 'timelarp',
  tagline: 'Proof of focus, sped up.',
  hudTagline: 'Study out loud. Speed up the grind.',
  description:
    'Record real study sessions, speed them up into a timelapse, and share proof of the focus with students who get it.',
  /** Full lockup for light surfaces (dark pill, cream wordmark + red dot). */
  logoLightUrl: '/brand/timelarp-lockup-black.png',
  /** Full lockup for dark surfaces (cream / light lockup). */
  logoDarkUrl: '/brand/timelarp-lockup-white.png',
  /** Back-compat alias used by older code paths. */
  logoUrl: '/brand/timelarp-lockup-black.png',
  /** Tight, transparent square mark for light surfaces. */
  logoMarkUrl: '/brand/timelarp-mark-transparent-ink.png',
  /** Tight, transparent square mark for dark surfaces. */
  logoMarkDarkUrl: '/brand/timelarp-mark-transparent-cream.png',
  /** Tight, transparent wordmark for light surfaces. */
  wordmarkUrl: '/brand/timelarp-wordmark-transparent-ink.png',
  /** Tight, transparent wordmark for dark surfaces. */
  wordmarkDarkUrl: '/brand/timelarp-wordmark-transparent-cream.png',
  year: new Date().getFullYear(),
  demoEmail: 'maya@timelarp.app',
  demoPassword: 'focus123',
  watermarkText: 'timelarp',
  hashtag: '#TimeLarp',
  catchphrase: 'TimeLarp your study',
  proofLine: '100% human effort. Zero AI slop.',
} as const;
