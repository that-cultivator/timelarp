/**
 * Branding system.
 *
 * The prototype ships with a temporary typographic wordmark and a small
 * geometric mark. When official assets arrive, drop them into /public/brand
 * and point logoUrl / logoMarkUrl at them — every surface reads from here.
 */
export const branding = {
  name: 'Time Larpers',
  wordmarkTop: 'TIME',
  wordmarkBottom: 'LARPERS',
  tagline: 'Study in public.',
  description:
    'Record your focus sessions, make them look good, and share the work with students who get it.',
  /** Optional full logo image, e.g. '/brand/time-larpers-logo.svg'. Takes priority over the wordmark. */
  logoUrl: null as string | null,
  /** Optional square mark, e.g. '/brand/time-larpers-mark.svg'. Takes priority over the built-in mark. */
  logoMarkUrl: null as string | null,
  year: new Date().getFullYear(),
  demoEmail: 'maya@timelarpers.app',
  demoPassword: 'focus123',
  watermarkText: 'TIME LARPERS',
} as const;
