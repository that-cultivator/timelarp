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
        borderRadius: 10 * u,
        backgroundColor: 'rgba(24, 20, 18, 0.82)',
        border: `${Math.max(0.75, 1 * u)}px solid rgba(255, 251, 245, 0.18)`,
        paddingLeft: 10 * u,
        paddingRight: 10 * u,
        gap: 8 * u,
        boxSizing: 'border-box',
        backdropFilter: 'blur(6px)',
      }}
    >
      <svg width={22 * u} height={22 * u} viewBox="0 0 22 22" fill="none" aria-hidden style={{ flexShrink: 0 }}>
        <rect x="1" y="1" width="20" height="20" rx="6" stroke={colors.cream} strokeOpacity="0.78" strokeWidth="1.5" />
        <path d="M7 6.5h8M7 15.5h8M7.5 6.8l7 8.4M14.5 6.8l-7 8.4" stroke={colors.cream} strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="17.2" cy="4.8" r="2" fill={colors.clay} />
      </svg>
      <span
        style={{
          fontFamily: fontFamilies.display,
          fontWeight: 800,
          fontSize: 15 * u,
          letterSpacing: '-0.04em',
          lineHeight: 1,
          color: colors.cream,
          whiteSpace: 'nowrap',
        }}
      >
        {branding.wordmark}
      </span>
      <span
        style={{
          marginLeft: 'auto',
          fontFamily: fontFamilies.mono,
          fontWeight: 500,
          fontSize: 6.5 * u,
          letterSpacing: '0.08em',
          lineHeight: 1,
          color: 'rgba(255, 251, 245, 0.55)',
          whiteSpace: 'nowrap',
          textTransform: 'uppercase',
        }}
      >
        Time-lapse
      </span>
    </div>
  );
}
