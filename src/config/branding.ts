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
  /** Cropped square mark on cream. */
  logoMarkUrl: '/brand/timelarp-mark.png',
  logoMarkDarkUrl: '/brand/timelarp-mark-dark.png',
  year: new Date().getFullYear(),
  demoEmail: 'maya@timelarp.app',
  demoPassword: 'focus123',
  watermarkText: 'timelarp',
  hashtag: '#TimeLarp',
  catchphrase: 'TimeLarp your study',
  proofLine: '100% human effort. Zero AI slop.',
} as const;
