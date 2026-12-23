import { Link } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';
import { buttonStyles } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { usePageTitle } from '../hooks/usePageTitle';

export function NotFoundPage() {
  usePageTitle('Page not found');
  return (
    <div className="mx-auto flex min-h-[62vh] max-w-[640px] flex-col justify-center">
      <EmptyState
        icon={<Compass size={21} />}
        eyebrow="404 · Off the syllabus"
        title="This page isn’t on the reading list"
        description="The link may be old, or the page packed up and left. Head back to your feed or go see what the campus is working on."
        action={
          <>
            <Link to="/" className={buttonStyles({ variant: 'dark', size: 'md' })}>
              <Home size={15} aria-hidden />
              Back to feed
            </Link>
            <Link to="/explore" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
              Explore sessions
            </Link>
          </>
        }
      />
    </div>
  );
}
