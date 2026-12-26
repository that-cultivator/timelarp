import { useEffect, useRef, type ReactNode } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { useAppStore } from './store/useAppStore';
import { ToastProvider } from './components/ui/Toast';
import { AppShell } from './components/layout/AppShell';
import { Brand } from './components/brand/Brand';
import { AuthPage } from './pages/AuthPage';
import { FeedPage } from './pages/FeedPage';
import { ExplorePage } from './pages/ExplorePage';
import { GroupsPage } from './pages/GroupsPage';
import { StudioPage } from './pages/StudioPage';
import { EditorPage } from './pages/EditorPage';
import { StatisticsPage } from './pages/StatisticsPage';
import { ProfilePage } from './pages/ProfilePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { SettingsPage } from './pages/SettingsPage';
import { PostDetailPage } from './pages/PostDetailPage';
import { NotFoundPage } from './pages/NotFoundPage';

function BootSplash() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-paper px-6 text-center">
      <Brand to="" size="lg" />
      <div className="flex items-center gap-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-muted">
        <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-clay" aria-hidden />
        Setting up your desk
      </div>
    </div>
  );
}

function HydrateOnce() {
  const hydrate = useAppStore((s) => s.hydrate);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void hydrate();
  }, [hydrate]);
  return null;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function RequireAuth({ children }: { children: ReactNode }) {
  const hydrated = useAppStore((s) => s.hydrated);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const location = useLocation();

  if (!hydrated) return <BootSplash />;
  if (!currentUserId) {
    return (
      <Navigate
        to="/auth"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }
  return <>{children}</>;
}

function AuthRoute() {
  const hydrated = useAppStore((s) => s.hydrated);
  const currentUserId = useAppStore((s) => s.currentUserId);
  if (!hydrated) return <BootSplash />;
  if (currentUserId) return <Navigate to="/" replace />;
  return <AuthPage />;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <HydrateOnce />
        <ScrollToTop />
        <Routes>
          <Route path="/auth" element={<AuthRoute />} />
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route path="/" element={<FeedPage />} />
            <Route path="/explore" element={<ExplorePage />} />
            <Route path="/groups" element={<GroupsPage />} />
            <Route path="/groups/:groupId" element={<GroupsPage />} />
            <Route path="/studio" element={<StudioPage />} />
            <Route path="/editor/:draftId" element={<EditorPage />} />
            <Route path="/statistics" element={<StatisticsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile/:userId" element={<ProfilePage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/post/:postId" element={<PostDetailPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ToastProvider>
    </BrowserRouter>
  );
}
