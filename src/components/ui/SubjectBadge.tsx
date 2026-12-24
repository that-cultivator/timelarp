import { getSubjectMeta } from '../../constants';
import { cn } from '../../lib/utils';

interface SubjectBadgeProps {
  subject: string;
  activity?: string;
  size?: 'sm' | 'md';
  className?: string;
  solid?: boolean;
}

export function SubjectBadge({ subject, activity, size = 'md', className, solid = false }: SubjectBadgeProps) {
  const meta = getSubjectMeta(subject);
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-full font-semibold leading-none',
        size === 'sm' ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-[12px]',
        className,
      )}
      style={
        solid
          ? { backgroundColor: meta.color, color: '#FFFBF5' }
          : { backgroundColor: meta.soft, color: meta.color }
      }
    >
      {!solid && <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: meta.color }} />}
      <span className="truncate">{subject}</span>
      {activity && (
        <>
          <span className="opacity-40">·</span>
          <span className="truncate font-medium opacity-80">{activity}</span>
        </>
      )}
    </span>
  );
}
