import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clapperboard, Film, Send, Video } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button, buttonStyles } from '../ui/Button';
import { SubjectBadge } from '../ui/SubjectBadge';
import { useToast } from '../ui/Toast';
import { useAppStore } from '../../store/useAppStore';
import { cn, formatCompactDuration, formatShortDate } from '../../lib/utils';

interface PostComposerProps {
  open: boolean;
  onClose: () => void;
  onPublished?: (postId: string) => void;
}

export function PostComposer({ open, onClose, onPublished }: PostComposerProps) {
  const currentUserId = useAppStore((s) => s.currentUserId);
  const drafts = useAppStore((s) => s.drafts);
  const updateDraft = useAppStore((s) => s.updateDraft);
  const publishDraft = useAppStore((s) => s.publishDraft);
  const toast = useToast();

  const userDrafts = useMemo(
    () =>
      drafts
        .filter((d) => d.userId === currentUserId)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [drafts, currentUserId],
  );
  const ready = useMemo(() => userDrafts.filter((d) => !d.publishedPostId && d.exportedRecordingId), [userDrafts]);
  const pending = useMemo(() => userDrafts.filter((d) => !d.publishedPostId && !d.exportedRecordingId), [userDrafts]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const selected = ready.find((d) => d.id === selectedId) ?? ready[0] ?? null;

  useEffect(() => {
    if (!open) return;
    const first = ready[0] ?? null;
    setSelectedId(first?.id ?? null);
    setCaption(first?.caption ?? '');
    setSubmitting(false);
  }, [open, ready]);

  const choose = (id: string) => {
    setSelectedId(id);
    const draft = ready.find((d) => d.id === id);
    setCaption(draft?.caption ?? '');
  };

  const handlePublish = () => {
    if (!selected || !selected.exportedRecordingId || submitting) return;
    setSubmitting(true);
    try {
      updateDraft(selected.id, { caption: caption.trim() });
      const post = publishDraft(selected.id, selected.exportedRecordingId);
      if (!post) {
        toast.error('That session could not be published. Please try again.');
        setSubmitting(false);
        return;
      }
      toast.success('Published to your feed.');
      onPublished?.(post.id);
      onClose();
    } catch (error) {
      console.error(error);
      toast.error('Something went wrong while publishing. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title="Share a session"
      maxWidth="sm"
    >
      {ready.length === 0 && pending.length === 0 ? (
        <div className="flex flex-col items-center px-2 py-8 text-center">
          <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 text-ink">
            <Clapperboard size={20} strokeWidth={1.9} aria-hidden />
          </span>
          <p className="text-[16px] font-bold tracking-[-0.015em] text-ink">No drafts yet</p>
          <p className="mt-1 text-[13.5px] text-muted">Record a session to share it.</p>
          <Link
            to="/studio"
            onClick={onClose}
            className={buttonStyles({ variant: 'primary', size: 'md', className: 'mt-5 rounded-full px-5' })}
          >
            <Video size={15} aria-hidden />
            Open Studio
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {ready.length === 0 && pending.length > 0 && (
            <p className="rounded-[12px] border border-butter/60 bg-butter-soft px-3.5 py-2.5 text-[13px] font-medium text-ink">
              Export a draft in the editor to publish it.
            </p>
          )}

          {ready.length > 0 && (
            <>
              <div>
                <p className="field-label">Select session</p>
                <div className="space-y-2">
                  {ready.map((draft) => {
                    const active = selected?.id === draft.id;
                    return (
                      <button
                        key={draft.id}
                        type="button"
                        onClick={() => choose(draft.id)}
                        aria-pressed={active}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-[12px] border px-3.5 py-3 text-left transition-all',
                          active
                            ? 'border-ink bg-paper shadow-[0_0_0_1px_rgb(var(--tl-ink))]'
                            : 'border-line bg-surface hover:border-line-strong',
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]',
                            active ? 'bg-ink text-surface' : 'bg-surface-2 text-ink-soft',
                          )}
                        >
                          <Film size={18} strokeWidth={1.8} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-bold text-ink">
                            {draft.title || 'Untitled session'}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                            <SubjectBadge subject={draft.subject} size="sm" />
                            <span>{formatCompactDuration(draft.durationSec)}</span>
                            <span className="opacity-50">·</span>
                            <span>{formatShortDate(draft.updatedAt)}</span>
                          </span>
                        </span>
                        {active && <CheckCircle2 size={17} className="shrink-0 text-clay" aria-hidden />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="composer-caption" className="text-[12.5px] font-semibold text-ink-soft">
                    Caption
                  </label>
                  <span className="font-mono text-[10px] text-muted tabular-nums">{caption.length}/500</span>
                </div>
                <textarea
                  id="composer-caption"
                  rows={3}
                  maxLength={500}
                  value={caption}
                  onChange={(event) => setCaption(event.target.value)}
                  placeholder="Add a caption…"
                  className="field-textarea text-[14px]"
                />
              </div>

              <div className="flex items-center justify-between gap-2.5 border-t border-line pt-4">
                <Link to="/studio" onClick={onClose} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-ink-soft hover:text-ink">
                  Record new <ArrowRight size={13} aria-hidden />
                </Link>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className={buttonStyles({ variant: 'ghost', size: 'md' })}
                  >
                    Cancel
                  </button>
                  <Button
                    variant="primary"
                    onClick={handlePublish}
                    loading={submitting}
                    disabled={!selected}
                    icon={<Send size={14} aria-hidden />}
                    className="rounded-full px-5"
                  >
                    Publish
                  </Button>
                </div>
              </div>
            </>
          )}

          {pending.length > 0 && (
            <div className="rounded-[12px] border border-line bg-paper px-3.5 py-3">
              <p className="mb-2 text-[11.5px] font-semibold text-muted">Not exported</p>
              <ul className="space-y-1.5">
                {pending.map((draft) => (
                  <li key={draft.id} className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-[13px] font-semibold text-ink">
                      {draft.title || 'Untitled session'}
                    </span>
                    <Link
                      to={`/editor/${draft.id}`}
                      onClick={onClose}
                      className="inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold text-clay hover:underline hover:underline-offset-2"
                    >
                      Edit <ArrowRight size={12} aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
