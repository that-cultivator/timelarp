import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn, uid } from '../../lib/utils';

type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
}

interface ToastContextValue {
  toast: (message: string, tone?: ToastTone) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = uid('toast');
      setToasts((current) => [...current.slice(-2), { id, tone, message }]);
      const timer = setTimeout(() => dismiss(id), tone === 'error' ? 5200 : 3600);
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      toast,
      success: (message) => toast(message, 'success'),
      error: (message) => toast(message, 'error'),
      info: (message) => toast(message, 'info'),
    }),
    [toast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 bottom-[88px] z-[130] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:left-auto lg:right-6 lg:items-end lg:px-0"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            role="status"
            className={cn(
              'pointer-events-auto flex w-full max-w-[400px] items-start gap-3 rounded-[12px] border px-4 py-3 text-[13px] font-medium leading-snug shadow-pop animate-fade-up',
              item.tone === 'success' && 'border-ink/10 bg-ink text-surface',
              item.tone === 'error' && 'border-danger/25 bg-surface text-danger',
              item.tone === 'info' && 'border-line-strong bg-surface text-ink',
            )}
          >
            {item.tone === 'success' && <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-[#8FD0AE]" />}
            {item.tone === 'error' && <AlertCircle size={17} className="mt-0.5 shrink-0" />}
            {item.tone === 'info' && <Info size={17} className="mt-0.5 shrink-0 text-ink-soft" />}
            <span className="flex-1">{item.message}</span>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className={cn(
                '-mr-1 mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded transition-opacity hover:opacity-70',
                item.tone === 'success' ? 'text-surface/70' : 'text-current opacity-60',
              )}
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
