import { Outlet } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { MobileNav } from './MobileNav';
import { MobileTopBar } from './MobileTopBar';
import { useAppStore } from '../../store/useAppStore';

export function AppShell() {
  const storageError = useAppStore((s) => s.storageError);

  return (
    <div className="min-h-dvh bg-paper">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-control focus:bg-ink focus:px-4 focus:py-2.5 focus:text-[13px] focus:font-semibold focus:text-surface"
      >
        Skip to content
      </a>
      <Sidebar />
      <div className="lg:pl-[256px]">
        <MobileTopBar />
        <main
          id="main-content"
          className="mx-auto w-full max-w-[1360px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-9"
        >
          {storageError && (
            <div
              role="alert"
              className="mb-6 flex items-start gap-3 rounded-[12px] border border-butter/60 bg-butter-soft px-4 py-3 text-[12.5px] leading-relaxed text-ink-soft"
            >
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-clay-dark" aria-hidden />
              <p>
                <span className="font-bold text-ink">Local storage is unavailable in this tab.</span> You can keep
                using the app, but sessions and recordings won’t be saved after you close it.{' '}
                <span className="text-muted">({storageError})</span>
              </p>
            </div>
          )}
          <Outlet />
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
