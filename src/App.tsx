import { useEffect, useRef, useState, type ReactNode } from 'react';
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
import { TasksPage } from './pages/TasksPage';
import { StudioPage } from './pages/StudioPage';
import { EditorPage } from './pages/EditorPage';
import { StatisticsPage } from './pages/StatisticsPage';
import { ProfilePage } from './pages/ProfilePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { SettingsPage } from './pages/SettingsPage';
import { PostDetailPage } from './pages/PostDetailPage';
import { NotFoundPage } from './pages/NotFoundPage';

const SPLASH_MIN_MS = 2600;
const SPLASH_FADE_MS = 380;

function BootSplash({ exiting = false }: { exiting?: boolean }) {
  return (
    <div
      className={`fixed inset-0 z-[100] flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-paper px-6 text-center transition-opacity duration-[380ms] ease-out ${
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100 animate-fade-in'
      }`}
    >
      {/* Subtle masked drafting dot grid */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-65 [[data-theme=dark]_&]:opacity-100"
        style={{
          backgroundImage: 'radial-gradient(rgb(var(--tl-ink) / 0.08) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
          WebkitMaskImage: 'radial-gradient(ellipse 60% 55% at 50% 50%, black 15%, transparent 90%)',
          maskImage: 'radial-gradient(ellipse 60% 55% at 50% 50%, black 15%, transparent 90%)',
        }}
      />
      {/* Gentle breathing crimson ambient halo */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[320px] w-[320px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-clay/[0.08] blur-3xl animate-pulse [[data-theme=dark]_&]:bg-clay/[0.15]"
      />

      <div className="relative z-[1] flex flex-col items-center">
        {/* Crisp animated mini pixel hourglass */}
        <svg
          viewBox="0 0 9 13"
          shapeRendering="crispEdges"
          aria-hidden
          className="mb-5"
          style={{ width: 32, height: 46 }}
        >
          {/* Top & bottom caps */}
          <rect x={0} y={0} width={9} height={1} fill="rgb(var(--tl-ink))" />
          <rect x={0} y={12} width={9} height={1} fill="rgb(var(--tl-ink))" />
          {/* Frame outline */}
          <rect x={1} y={1} width={1} height={3} fill="rgb(var(--tl-ink))" />
          <rect x={7} y={1} width={1} height={3} fill="rgb(var(--tl-ink))" />
          <rect x={2} y={4} width={1} height={1} fill="rgb(var(--tl-ink))" />
          <rect x={6} y={4} width={1} height={1} fill="rgb(var(--tl-ink))" />
          <rect x={3} y={5} width={1} height={3} fill="rgb(var(--tl-ink))" />
          <rect x={5} y={5} width={1} height={3} fill="rgb(var(--tl-ink))" />
          <rect x={2} y={8} width={1} height={1} fill="rgb(var(--tl-ink))" />
          <rect x={6} y={8} width={1} height={1} fill="rgb(var(--tl-ink))" />
          <rect x={1} y={9} width={1} height={3} fill="rgb(var(--tl-ink))" />
          <rect x={7} y={9} width={1} height={3} fill="rgb(var(--tl-ink))" />
          {/* Top sand */}
          <rect x={2} y={2} width={5} height={2} fill="rgb(var(--tl-clay))" />
          <rect x={3} y={4} width={3} height={1} fill="rgb(var(--tl-clay))" />
          {/* Trickling sand pixel */}
          <rect x={4} y={6} width={1} height={1} fill="#F5B841" className="pixel-sand" />
          {/* Bottom sand pile */}
          <rect x={3} y={10} width={3} height={1} fill="rgb(var(--tl-clay))" opacity={0.85} />
          <rect x={2} y={11} width={5} height={1} fill="rgb(var(--tl-clay))" />
        </svg>

        <Brand to="" size="lg" />

        {/* Sleek hairline indeterminate crimson sweep bar */}
        <div className="relative mt-7 h-[2px] w-[156px] overflow-hidden rounded-full bg-line">
          <span
            aria-hidden
            className="splash-sweep absolute inset-y-0 left-0 w-[56px] rounded-full bg-gradient-to-r from-transparent via-clay to-transparent"
          />
        </div>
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

  if (!hydrated) return null;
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
  if (!hydrated) return null;
  if (currentUserId) return <Navigate to="/" replace />;
  return <AuthPage />;
}

export default function App() {
  const hydrated = useAppStore((s) => s.hydrated);
  const [minDelayDone, setMinDelayDone] = useState(false);
  const [splashVisible, setSplashVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setMinDelayDone(true), SPLASH_MIN_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const ready = hydrated && minDelayDone;

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => setSplashVisible(false), SPLASH_FADE_MS);
    return () => window.clearTimeout(timer);
  }, [ready]);

  return (
    <BrowserRouter>
      <ToastProvider>
        <HydrateOnce />
        <ScrollToTop />
        {splashVisible && <BootSplash exiting={ready} />}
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
            <Route path="/tasks" element={<TasksPage />} />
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
