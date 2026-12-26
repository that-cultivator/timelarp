import { Link } from 'react-router-dom';
import { ArrowLeft, ListTodo, Video } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { buttonStyles } from '../components/ui/Button';
import { LiquidGlass } from '../components/ui/LiquidGlass';
import { usePageTitle } from '../hooks/usePageTitle';

export function TasksPage() {
  usePageTitle('Tasks');

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <PageHeader
        eyebrow="Coming soon"
        title={
          <>
            Tasks are <em>on the way.</em>
          </>
        }
        description="A calm checklist tied directly to your study sessions and timelapses — check things off while the camera rolls."
      />

      <LiquidGlass specular={false} interactive={false} className="p-8 text-center sm:p-12">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] border border-clay/25 bg-clay-soft text-clay">
          <ListTodo size={26} strokeWidth={2} aria-hidden />
        </span>

        <p className="mt-5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-clay">
          In progress
        </p>
        <h2 className="mt-2 font-serif text-[26px] leading-[1.08] tracking-[-0.02em] text-ink sm:text-[30px]">
          Coming soon to your desk
        </h2>
        <p className="mx-auto mt-3 max-w-[420px] text-[13.5px] leading-relaxed text-ink-soft">
          Soon you’ll be able to plan daily goals, link tasks to subjects, and attach completed items to every timelapse you ship.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
          <Link to="/studio" className={buttonStyles({ variant: 'primary', size: 'md' })}>
            <Video size={15} aria-hidden />
            Record a session
          </Link>
          <Link to="/" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
            <ArrowLeft size={15} aria-hidden />
            Back to Home
          </Link>
        </div>
      </LiquidGlass>
    </div>
  );
}
