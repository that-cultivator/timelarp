import { getSubjectMeta } from '../../constants';
import { getSubjectBannerVariant, PixelBanner } from './PixelBanner';

interface SubjectBadgeProps {
  subject: string;
  activity?: string;
  size?: 'sm' | 'md';
  className?: string;
  solid?: boolean;
}

export function SubjectBadge({ subject, activity, size = 'sm', className, solid = false }: SubjectBadgeProps) {
  const meta = getSubjectMeta(subject);
  const variant = getSubjectBannerVariant(subject, meta.category);

  return (
    <PixelBanner
      variant={variant}
      size={size}
      fill={solid ? meta.color : meta.soft}
      stroke={solid ? '#181412' : meta.color}
      textColor={solid ? '#FFFBF5' : meta.color}
      rivet={solid ? '#FFFBF5' : meta.color}
      highlight={solid ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.52)'}
      className={className}
    >
      <span className="truncate">{subject}</span>
      {activity && (
        <>
          <span className="opacity-45" aria-hidden>
            /
          </span>
          <span className="truncate font-semibold opacity-80">{activity}</span>
        </>
      )}
    </PixelBanner>
  );
}
