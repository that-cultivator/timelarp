import { branding } from '../../config/branding';
import { WATERMARK_DESIGN } from '../../lib/widgets';
import { colors, fontFamilies } from '../../lib/tokens';

/** DOM twin of drawWatermark() so the live preview matches the exported pixels. */
export function WatermarkOverlay({ u }: { u: number }) {
  const { x, y, w, h } = WATERMARK_DESIGN;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-10 flex select-none items-center"
      style={{
        left: x * u,
        top: y * u,
        width: w * u,
        height: h * u,
        borderRadius: 8 * u,
        backgroundColor: 'rgba(27, 26, 23, 0.78)',
        border: `${Math.max(0.75, 1 * u)}px solid rgba(255, 253, 248, 0.18)`,
        paddingLeft: 13.5 * u,
        gap: 6.5 * u,
        boxSizing: 'border-box',
      }}
    >
      <svg width={16 * u} height={16 * u} viewBox="0 0 18 18" fill="none" aria-hidden>
        <circle cx="9" cy="9" r="7" stroke={colors.cream} strokeWidth="1.8" />
        <path d="M9 5v4.2l2.9 1.8" stroke={colors.cream} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="9" cy="9" r="1.6" fill={colors.clay} />
      </svg>
      <span
        style={{
          fontFamily: fontFamilies.mono,
          fontSize: 11 * u,
          fontWeight: 700,
          letterSpacing: '0.1em',
          lineHeight: 1,
          color: colors.cream,
          whiteSpace: 'nowrap',
        }}
      >
        {branding.watermarkText}
      </span>
    </div>
  );
}
