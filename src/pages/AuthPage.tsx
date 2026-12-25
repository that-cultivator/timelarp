import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  AtSign,
  BarChart3,
  Eye,
  EyeOff,
  GraduationCap,
  LayoutGrid,
  Play,
  ShieldCheck,
  UserRound,
  Video,
} from 'lucide-react';
import { Brand } from '../components/brand/Brand';
import { PixelBanner } from '../components/ui/PixelBanner';
import { Button } from '../components/ui/Button';
import { branding } from '../config/branding';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAppStore } from '../store/useAppStore';
import { cn } from '../lib/utils';

type AuthMode = 'signin' | 'register';

const FEATURES = [
  {
    icon: Video,
    title: 'Real timelapse capture',
    text: 'Your camera, compressed frame by frame in the browser.',
  },
  {
    icon: LayoutGrid,
    title: 'Widgets that make it yours',
    text: 'Timers, streaks and custom type — baked into the export.',
  },
  {
    icon: BarChart3,
    title: 'Stats & share cards',
    text: 'Every number comes from the sessions you actually log.',
  },
];

export function AuthPage() {
  usePageTitle('Sign in');
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAppStore((s) => s.login);
  const register = useAppStore((s) => s.register);
  const enterDemo = useAppStore((s) => s.enterDemo);

  const fromState = (location.state as { from?: string } | null)?.from;
  const destination = fromState && fromState !== '/auth' ? fromState : '/';

  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [school, setSchool] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (mode === 'signin') {
      const result = login(email, password);
      if (!result.ok) {
        setError(result.error ?? 'Those details didn’t work. Try again.');
        return;
      }
    } else {
      const result = register({ displayName, username, email, password, school });
      if (!result.ok) {
        setError(result.error ?? 'We couldn’t create that account. Check your details.');
        return;
      }
    }
    navigate(destination, { replace: true });
  };

  const handleDemo = () => {
    setError(null);
    enterDemo();
    navigate(destination === '/auth' ? '/' : destination, { replace: true });
  };

  const fillDemoDetails = () => {
    setMode('signin');
    setEmail(branding.demoEmail);
    setPassword(branding.demoPassword);
    setError(null);
  };

  return (
    <div className="grid min-h-dvh bg-paper lg:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)]">
      {/* Editorial panel */}
      <section className="relative hidden overflow-hidden bg-ink text-surface lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-between lg:px-12 lg:py-11 xl:px-16">
        <div className="pointer-events-none absolute inset-0 surface-grid" aria-hidden />
        <div
          className="pointer-events-none absolute -left-24 bottom-[-160px] h-[420px] w-[420px] rounded-full border border-surface/10"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -left-10 bottom-[-100px] h-[300px] w-[300px] rounded-full border border-clay/30"
          aria-hidden
        />

        <div className="relative">
          <Brand to="" tone="dark" size="lg" />
        </div>

        <div className="relative max-w-[560px] py-8">
          <div className="mb-5 flex items-center gap-3">
            <span className="h-[2px] w-6 rounded-full bg-clay" aria-hidden />
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-surface/50">
              A study companion for people who show their work
            </p>
          </div>
          <h2 className="text-balance font-serif text-[52px] leading-[0.96] tracking-[-0.015em] text-surface xl:text-[64px]">
            The work is the content.
            <br />
            <em className="italic text-clay">Show yours.</em>
          </h2>
          <p className="mt-5 max-w-[440px] text-pretty text-[14.5px] leading-relaxed text-surface/65">
            Record real focus sessions, make them look like you, and share the messy middle with students who
            get it.
          </p>

          <div className="relative mt-8 w-full max-w-[420px]">
            <div className="relative aspect-video overflow-hidden rounded-[14px] border border-surface/15 bg-[#12110F] shadow-[0_30px_60px_-30px_rgba(0,0,0,0.8)]">
              <img
                src="/samples/posters/coding-sprint.jpg"
                alt=""
                aria-hidden
                className="h-full w-full object-cover opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/55 via-transparent to-ink/25" aria-hidden />
              <div className="absolute left-3.5 top-3.5 rounded-[7px] border border-surface/15 bg-ink/85 px-3 py-2">
                <p className="font-mono text-[8px] font-semibold uppercase leading-none tracking-[0.14em] text-surface/55">
                  Focus timer
                </p>
                <p className="mt-1.5 text-[20px] font-bold leading-none tabular-nums tracking-[-0.01em] text-surface">
                  01:42:18
                </p>
              </div>
              <div className="absolute bottom-3.5 right-3.5 flex items-center gap-1.5 rounded-[6px] border border-surface/15 bg-ink/85 px-2.5 py-1.5">
                <svg width="13" height="13" viewBox="0 0 18 18" fill="none" aria-hidden>
                  <circle cx="9" cy="9" r="7" stroke="#FFFBF5" strokeWidth="1.8" />
                  <path d="M9 5v4.2l2.9 1.8" stroke="#FFFBF5" strokeWidth="1.8" strokeLinecap="round" />
                  <circle cx="9" cy="9" r="1.6" fill="#B51D04" />
                </svg>
                <span className="font-mono text-[8.5px] font-bold uppercase leading-none tracking-[0.1em] text-surface">
                  {branding.watermarkText}
                </span>
              </div>
            </div>
            <p className="mt-3 flex items-center gap-2 font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-surface/40">
              <span className="h-1 w-1 rounded-full bg-clay" aria-hidden />
              Every export carries widgets + watermark
            </p>
          </div>
        </div>

        <ul className="relative grid grid-cols-3 gap-6 border-t border-surface/10 pt-6">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <li key={feature.title}>
                <Icon size={17} className="text-clay" strokeWidth={1.9} aria-hidden />
                <p className="mt-2.5 text-[12.5px] font-bold leading-tight text-surface">{feature.title}</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-surface/50">{feature.text}</p>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Form panel */}
      <section className="flex min-h-dvh flex-col">
        <header className="flex items-center justify-between px-5 pb-2 pt-5 sm:px-10 lg:hidden">
          <Brand to="" size="md" />
          <PixelBanner
            variant="scroll"
            size="sm"
            fill="#FFF8E8"
            stroke="#5B403B"
            textColor="#5B403B"
            rivet="#8A7773"
          >
            Local prototype
          </PixelBanner>
        </header>

        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-10 sm:py-12">
          <div className="w-full max-w-[424px]">
            <div className="mb-5 flex items-center gap-2.5">
              <span className="h-[2px] w-5 rounded-full bg-clay" aria-hidden />
              <p className="eyebrow text-ink-soft">{mode === 'signin' ? 'Welcome back' : 'New around here'}</p>
            </div>
            <h1 className="text-balance font-serif text-[42px] leading-[0.98] tracking-[-0.015em] text-ink sm:text-[46px]">
              {mode === 'signin' ? (
                <>
                  Pick up where <em className="italic text-clay">you left off.</em>
                </>
              ) : (
                <>
                  Start your <em className="italic text-clay">first streak.</em>
                </>
              )}
            </h1>
            <p className="mt-3.5 text-pretty text-[13.5px] leading-relaxed text-ink-soft">
              {mode === 'signin'
                ? 'Sign in to your local desk, check your stats and see what your people have been shipping.'
                : 'Create a local account to log sessions, record timelapses and share cards of your real progress.'}
            </p>

            <div
              role="tablist"
              aria-label="Authentication mode"
              className="mt-7 grid grid-cols-2 gap-1 rounded-[12px] border border-line bg-surface p-1"
            >
              {(
                [
                  { id: 'signin', label: 'Sign in' },
                  { id: 'register', label: 'Create account' },
                ] as Array<{ id: AuthMode; label: string }>
              ).map((item) => {
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => switchMode(item.id)}
                    className={cn(
                      'h-9 rounded-[9px] text-[12.5px] font-semibold leading-none transition-colors',
                      active ? 'bg-ink text-surface' : 'text-ink-soft hover:bg-surface-2 hover:text-ink',
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              {mode === 'register' && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="auth-name" className="field-label">
                        Display name
                      </label>
                      <div className="relative">
                        <UserRound
                          size={15}
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                          aria-hidden
                        />
                        <input
                          id="auth-name"
                          type="text"
                          autoComplete="name"
                          value={displayName}
                          onChange={(event) => setDisplayName(event.target.value)}
                          placeholder="Alex Morgan"
                          className="field-input pl-9"
                          maxLength={48}
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="auth-username" className="field-label">
                        Username
                      </label>
                      <div className="relative">
                        <AtSign
                          size={15}
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                          aria-hidden
                        />
                        <input
                          id="auth-username"
                          type="text"
                          autoComplete="username"
                          value={username}
                          onChange={(event) => setUsername(event.target.value)}
                          placeholder="alexstudies"
                          className="field-input pl-9"
                          maxLength={20}
                          autoCapitalize="none"
                          spellCheck={false}
                        />
                      </div>
                    </div>
                  </div>
                  <p className="-mt-1.5 text-[11.5px] leading-relaxed text-muted">
                    3–20 characters · letters, numbers, dots or underscores.
                  </p>
                </>
              )}

              <div>
                <label htmlFor="auth-email" className="field-label">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@university.edu"
                  className="field-input"
                  spellCheck={false}
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-school" className="field-label">
                    School or course <span className="font-normal text-muted">(optional)</span>
                  </label>
                  <div className="relative">
                    <GraduationCap
                      size={15}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                      aria-hidden
                    />
                    <input
                      id="auth-school"
                      type="text"
                      autoComplete="organization"
                      value={school}
                      onChange={(event) => setSchool(event.target.value)}
                      placeholder="University of Leeds · Computer Science"
                      className="field-input pl-9"
                      maxLength={80}
                    />
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="auth-password" className="field-label">
                    Password
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={fillDemoDetails}
                      className="mb-1.5 text-[11.5px] font-semibold text-clay-dark hover:underline hover:underline-offset-2"
                    >
                      Use demo details
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={mode === 'signin' ? 'Your password' : 'At least 6 characters'}
                    className="field-input pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[8px] text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[11px] border border-danger/25 bg-danger-soft px-3.5 py-3 text-[12.5px] font-medium leading-relaxed text-danger"
                >
                  <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden />
                  <span>{error}</span>
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                icon={<ArrowRight size={17} aria-hidden />}
                className="mt-1"
              >
                {mode === 'signin' ? 'Sign in to your desk' : 'Create my local account'}
              </Button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <span className="h-px flex-1 bg-line" aria-hidden />
              <span className="font-mono text-[9.5px] font-medium uppercase tracking-[0.16em] text-muted">
                or skip the form
              </span>
              <span className="h-px flex-1 bg-line" aria-hidden />
            </div>

            <button
              type="button"
              onClick={handleDemo}
              className="group flex w-full items-center gap-3.5 rounded-[13px] border border-ink bg-surface px-4 py-3.5 text-left transition-all hover:bg-ink hover:text-surface active:translate-y-px"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-clay text-surface transition-transform group-hover:scale-105">
                <Play size={16} fill="currentColor" className="translate-x-[1px]" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-bold leading-tight">Enter the demo as Maya Chen</span>
                <span className="mt-1 block font-mono text-[9.5px] font-medium uppercase tracking-[0.08em] opacity-55">
                  60 days of sessions · 2 posted timelapses
                </span>
              </span>
              <ArrowRight
                size={17}
                className="shrink-0 opacity-40 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100"
                aria-hidden
              />
            </button>
            <p className="mt-2.5 flex items-center justify-between gap-2 px-1 font-mono text-[10px] text-muted">
              <span className="truncate">{branding.demoEmail}</span>
              <span className="shrink-0">{branding.demoPassword}</span>
            </p>

            <div className="mt-7 flex items-start gap-2.5 rounded-[12px] border border-line bg-surface px-3.5 py-3">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-moss" aria-hidden />
              <p className="text-[11.5px] leading-relaxed text-ink-soft">
                <span className="font-semibold text-ink">Local prototype auth.</span> Accounts, passwords and
                recordings live only in this browser. No email is sent and nothing leaves your device.
              </p>
            </div>
          </div>
        </div>

        <footer className="px-5 pb-6 text-center font-mono text-[9px] uppercase tracking-[0.14em] text-muted sm:px-10">
          © {branding.year} {branding.name} · {branding.tagline}
        </footer>
      </section>
    </div>
  );
}
