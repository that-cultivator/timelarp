import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { CollapsedAmbientRail } from './CollapsedAmbientRail';
import { MobileNav } from './MobileNav';
import { MobileTopBar } from './MobileTopBar';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../../lib/utils';

const STORAGE_KEY = 'timelarp:sidebar-collapsed';

function readInitialCollapsed(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function AppShell() {
  const storageError = useAppStore((s) => s.storageError);
  const { pathname } = useLocation();
  const isFeed = pathname === '/';
  const isGroups = pathname.startsWith('/groups');
  const isEditor = pathname.startsWith('/editor');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() =>
    isEditor ? true : readInitialCollapsed(),
  );

  // Auto-collapse sidebar whenever entering the video editor for maximum canvas width;
  // restore the user's saved sidebar preference when leaving the editor.
  useEffect(() => {
    setSidebarCollapsed(isEditor ? true : readInitialCollapsed());
  }, [isEditor]);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      if (!isEditor) {
        try {
          window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
        } catch {
          // ignore storage restrictions
        }
      }
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'b') return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      toggleSidebar();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="min-h-dvh overflow-x-clip bg-paper">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-control focus:bg-ink focus:px-4 focus:py-2.5 focus:text-[13px] focus:font-semibold focus:text-surface"
      >
        Skip to content
      </a>
      <Sidebar collapsed={sidebarCollapsed} onToggleCollapse={toggleSidebar} stretchOnFeed={isFeed} />
      {isFeed && <CollapsedAmbientRail visible={sidebarCollapsed} onExpand={toggleSidebar} />}
      <div
        className={cn(
          'transition-[padding-left] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
          isFeed
            ? 'lg:pl-[308px] xl:pl-[max(308px,calc((100vw-1028px)/2))]'
            : sidebarCollapsed
              ? 'lg:pl-[74px]'
              : 'lg:pl-[308px]',
        )}
      >
        <MobileTopBar />
        <main
          id="main-content"
          className={cn(
            'w-full',
            isGroups || isEditor
              ? 'px-0 pt-0 pb-0'
              : isFeed
                ? 'px-0 pb-28 pt-0 lg:pb-16'
                : 'mx-auto max-w-[1360px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-9',
          )}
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
