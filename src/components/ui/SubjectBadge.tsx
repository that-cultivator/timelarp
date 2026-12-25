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
        'inline-flex max-w-full items-center gap-1.5 rounded-[2px] border font-mono font-bold uppercase leading-none tracking-[0.06em]',
        size === 'sm' ? 'px-2 py-1 text-[9.5px]' : 'px-2.5 py-1.5 text-[10.5px]',
        className,
      )}
      style={
        solid
          ? {
              backgroundColor: meta.color,
              borderColor: '#181412',
              color: '#FFFBF5',
              boxShadow: '2px 2px 0 0 #181412',
            }
          : {
              backgroundColor: meta.soft,
              borderColor: meta.color,
              color: meta.color,
              boxShadow: `2px 2px 0 0 ${meta.color}`,
            }
      }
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
    </span>
  );
}
