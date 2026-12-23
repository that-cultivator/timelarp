import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { format } from 'date-fns';
import { AlertCircle, Clock, Plus } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { useAppStore } from '../../store/useAppStore';
import { ACTIVITIES, SUBJECT_NAMES } from '../../constants';
import { cn, formatCompactDuration, formatDateTimeInput } from '../../lib/utils';
import type { StudySession } from '../../types';

interface LogSessionModalProps {
  open: boolean;
  onClose: () => void;
  onLogged?: (session: StudySession) => void;
}

type TimeMode = 'duration' | 'range';

const QUICK_MINUTES = [25, 45, 60, 90, 120];

function defaultStart(): Date {
  const date = new Date();
  date.setSeconds(0, 0);
  date.setMinutes(date.getMinutes() - 45);
  return date;
}

export function LogSessionModal({ open, onClose, onLogged }: LogSessionModalProps) {
  const toast = useToast();
  const addSession = useAppStore((s) => s.addSession);
  const preferences = useAppStore((s) => s.preferences);

  const defaultSubject = SUBJECT_NAMES.includes(preferences.defaultSubject)
    ? preferences.defaultSubject
    : 'Computer Science';
  const defaultActivity = ACTIVITIES.includes(preferences.defaultActivity)
    ? preferences.defaultActivity
    : 'Deep work';

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(defaultSubject);
  const [activity, setActivity] = useState(defaultActivity);
  const [mode, setMode] = useState<TimeMode>('duration');
  const [startAt, setStartAt] = useState(() => formatDateTimeInput(defaultStart()));
  const [durationMin, setDurationMin] = useState('45');
  const [endAt, setEndAt] = useState(() => formatDateTimeInput(new Date()));
  const [error, setError] = useState<string | null>(null);

  // Reset the form each time the modal opens.
  useEffect(() => {
    if (!open) return;
    const start = defaultStart();
    const end = new Date(start.getTime() + 45 * 60_000);
    setTitle('');
    setSubject(defaultSubject);
    setActivity(defaultActivity);
    setMode('duration');
    setStartAt(formatDateTimeInput(start));
    setDurationMin('45');
    setEndAt(formatDateTimeInput(end));
    setError(null);
  }, [open, defaultSubject, defaultActivity]);

  const preview = useMemo(() => {
    const start = new Date(startAt);
    if (Number.isNaN(start.getTime())) return null;
    if (mode === 'duration') {
      const mins = Number(durationMin);
      if (!Number.isFinite(mins) || mins <= 0) return null;
      return { totalSec: Math.round(mins * 60), end: new Date(start.getTime() + mins * 60_000) };
    }
    const end = new Date(endAt);
    if (Number.isNaN(end.getTime())) return null;
    const totalSec = Math.round((end.getTime() - start.getTime()) / 1000);
    if (totalSec <= 0) return null;
    return { totalSec, end };
  }, [startAt, durationMin, endAt, mode]);

  const switchMode = (next: TimeMode) => {
    if (next === mode) return;
    setError(null);
    if (next === 'range') {
      const start = new Date(startAt);
      const mins = Number(durationMin);
      const safeMins = Number.isFinite(mins) && mins > 0 ? mins : 45;
      if (!Number.isNaN(start.getTime())) {
        setEndAt(formatDateTimeInput(new Date(start.getTime() + safeMins * 60_000)));
      }
    } else {
      const start = new Date(startAt);
      const end = new Date(endAt);
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end > start) {
        setDurationMin(String(Math.max(1, Math.round((end.getTime() - start.getTime()) / 60_000))));
      }
    }
    setMode(next);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const start = new Date(startAt);
    if (!startAt || Number.isNaN(start.getTime())) {
      setError('Pick a valid start date and time.');
      return;
    }

    let totalSec: number;
    let end: Date;
    if (mode === 'duration') {
      const mins = Number(durationMin);
      if (!Number.isFinite(mins) || mins < 1) {
        setError('Enter a duration of at least 1 minute.');
        return;
      }
      if (mins > 12 * 60) {
        setError('A single session can’t be longer than 12 hours — split it into smaller blocks.');
        return;
      }
      totalSec = Math.round(mins * 60);
      end = new Date(start.getTime() + totalSec * 1000);
    } else {
      end = new Date(endAt);
      if (!endAt || Number.isNaN(end.getTime())) {
        setError('Pick a valid finish date and time.');
        return;
      }
      totalSec = Math.round((end.getTime() - start.getTime()) / 1000);
      if (totalSec < 60) {
        setError('The finish time needs to be at least a minute after the start.');
        return;
      }
      if (totalSec > 12 * 3600) {
        setError('A single session can’t be longer than 12 hours — split it into smaller blocks.');
        return;
      }
    }

    try {
      const session = addSession({
        title: title.trim() || `${activity} · ${subject}`,
        subject,
        activity,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        durationSec: totalSec,
        source: 'manual',
      });
      toast.success(`Logged ${formatCompactDuration(totalSec)} of ${subject}.`);
      onLogged?.(session);
      onClose();
    } catch (err) {
      console.error('Could not log manual session:', err);
      setError(err instanceof Error ? err.message : 'The session could not be saved. Please try again.');
    }
  };

  return (
    <Modal open={open} onClose={onClose} eyebrow="Manual entry" title="Log a study session" maxWidth="md">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="log-subject" className="field-label">
              Subject
            </label>
            <select
              id="log-subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              className="field-select text-[13.5px]"
            >
              {SUBJECT_NAMES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="log-activity" className="field-label">
              Activity
            </label>
            <select
              id="log-activity"
              value={activity}
              onChange={(event) => setActivity(event.target.value)}
              className="field-select text-[13.5px]"
            >
              {ACTIVITIES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="log-title" className="text-[12.5px] font-semibold text-ink-soft">
              Title <span className="font-normal text-muted">(optional)</span>
            </label>
            <span className="font-mono text-[10px] text-muted">{title.length}/70</span>
          </div>
          <input
            id="log-title"
            type="text"
            maxLength={70}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={`${activity} · ${subject}`}
            className="field-input text-[14px]"
          />
        </div>

        <div>
          <p className="field-label">When &amp; how long</p>
          <div
            role="tablist"
            aria-label="How to enter the time"
            className="mb-3 grid grid-cols-2 gap-1 rounded-[11px] border border-line bg-paper p-1"
          >
            {(
              [
                { id: 'duration', label: 'Start time + duration' },
                { id: 'range', label: 'Start and finish time' },
              ] as Array<{ id: TimeMode; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={mode === item.id}
                onClick={() => switchMode(item.id)}
                className={cn(
                  'h-9 rounded-[8px] px-2 text-[12px] font-semibold leading-none transition-colors',
                  mode === item.id ? 'bg-ink text-surface' : 'text-ink-soft hover:bg-surface hover:text-ink',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="log-start" className="field-label">
                Started
              </label>
              <input
                id="log-start"
                type="datetime-local"
                value={startAt}
                onChange={(event) => setStartAt(event.target.value)}
                className="field-input text-[13.5px]"
              />
            </div>

            {mode === 'duration' ? (
              <div>
                <label htmlFor="log-duration" className="field-label">
                  Duration
                </label>
                <div className="relative">
                  <input
                    id="log-duration"
                    type="number"
                    min={1}
                    max={720}
                    step={1}
                    inputMode="numeric"
                    value={durationMin}
                    onChange={(event) => setDurationMin(event.target.value)}
                    className="field-input pr-16 text-[13.5px]"
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted">
                    minutes
                  </span>
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="log-end" className="field-label">
                  Finished
                </label>
                <input
                  id="log-end"
                  type="datetime-local"
                  value={endAt}
                  onChange={(event) => setEndAt(event.target.value)}
                  className="field-input text-[13.5px]"
                />
              </div>
            )}
          </div>

          {mode === 'duration' && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {QUICK_MINUTES.map((mins) => {
                const active = Number(durationMin) === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDurationMin(String(mins))}
                    aria-pressed={active}
                    className={cn(
                      'h-8 rounded-full border px-3 font-mono text-[10.5px] font-semibold leading-none transition-colors',
                      active
                        ? 'border-ink bg-ink text-surface'
                        : 'border-line bg-surface text-ink-soft hover:border-ink hover:text-ink',
                    )}
                  >
                    {mins}m
                  </button>
                );
              })}
            </div>
          )}

          {preview && (
            <div className="mt-3 flex items-start gap-2.5 rounded-[11px] border border-line bg-paper px-3.5 py-2.5">
              <Clock size={15} className="mt-0.5 shrink-0 text-clay" aria-hidden />
              <p className="text-[12px] leading-relaxed text-ink-soft">
                Adds{' '}
                <span className="font-bold text-ink">{formatCompactDuration(preview.totalSec)}</span> to{' '}
                <span className="font-semibold text-ink">{format(preview.end, 'EEEE d MMM')}</span>
                <span className="text-muted">
                  {' '}
                  · {format(new Date(startAt), 'h:mm a')} – {format(preview.end, 'h:mm a')}
                </span>
              </p>
            </div>
          )}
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

        <div className="flex flex-col-reverse gap-2.5 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-end">
          <Button variant="ghost" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="md" icon={<Plus size={16} aria-hidden />}>
            Add to my stats
          </Button>
        </div>
      </form>
    </Modal>
  );
}
