import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clapperboard, Film, Send, Video } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button, buttonStyles } from '../ui/Button';
import { SubjectBadge } from '../ui/SubjectBadge';
import { EmptyState } from '../ui/EmptyState';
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
  const posts = useAppStore((s) => s.posts);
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
  const publishedCount = posts.filter((p) => p.userId === currentUserId).length;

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
      eyebrow="New post"
      title="Share a session"
      maxWidth="md"
    >
      {ready.length === 0 && pending.length === 0 ? (
        <EmptyState
          compact
          icon={<Clapperboard size={20} />}
          eyebrow="Nothing waiting"
          title="Your first timelapse starts in the studio"
          description="Record a focus session, add a few overlays, export it with the Time Larpers watermark, then share it right here."
          action={
            <>
              <Link to="/studio" onClick={onClose} className={buttonStyles({ variant: 'primary', size: 'md' })}>
                <Video size={15} aria-hidden />
                Open Recording Studio
              </Link>
              {publishedCount > 0 && (
                <span className="text-[12px] text-muted">You’ve already shared {publishedCount}.</span>
              )}
            </>
          }
        />
      ) : (
        <div className="space-y-5">
          {ready.length === 0 && pending.length > 0 && (
            <div className="rounded-[12px] border border-butter/60 bg-butter-soft px-4 py-3.5">
              <p className="text-[13px] font-bold text-ink">Your take is nearly ready.</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
                Open it in the editor, check your overlays, and export the watermarked video to publish it here.
              </p>
            </div>
          )}

          {ready.length > 0 && (
            <>
              <div>
                <p className="field-label">Choose an exported session</p>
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
                            'flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px]',
                            active ? 'bg-ink text-surface' : 'bg-surface-2 text-ink-soft',
                          )}
                        >
                          <Film size={19} strokeWidth={1.8} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-bold text-ink">
                            {draft.title || 'Untitled session'}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                            <SubjectBadge subject={draft.subject} size="sm" />
                            <span>{formatCompactDuration(draft.durationSec)} focus</span>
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
                  <span className="font-mono text-[10px] text-muted">{caption.length}/500</span>
                </div>
                <textarea
                  id="composer-caption"
                  rows={3}
                  maxLength={500}
                  value={caption}
                  onChange={(event) => setCaption(event.target.value)}
                  placeholder="What did you work on? What almost broke? What clicked?"
                  className="field-textarea text-[13.5px]"
                />
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                  Your exported video already carries the Time Larpers watermark. Your session length ({selected ? formatCompactDuration(selected.durationSec) : '—'}) will appear on the post.
                </p>
              </div>

              <div className="flex flex-col-reverse gap-2.5 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className={buttonStyles({ variant: 'ghost', size: 'md' })}
                  >
                    Cancel
                  </button>
                  <Link to="/studio" onClick={onClose} className="link-quiet inline-flex items-center gap-1 text-[12px]">
                    Record a new one <ArrowRight size={12} aria-hidden />
                  </Link>
                </div>
                <Button
                  variant="primary"
                  onClick={handlePublish}
                  loading={submitting}
                  disabled={!selected}
                  icon={<Send size={14} aria-hidden />}
                >
                  Publish to feed
                </Button>
              </div>
            </>
          )}

          {pending.length > 0 && (
            <div className={cn('rounded-[12px] border border-line bg-paper px-3.5 py-3', ready.length > 0 && 'mt-1')}>
              <p className="eyebrow mb-2 text-[9px] text-muted">Waiting for export</p>
              <ul className="space-y-1.5">
                {pending.map((draft) => (
                  <li key={draft.id} className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-[12.5px] font-semibold text-ink">
                      {draft.title || 'Untitled session'}
                    </span>
                    <Link
                      to={`/editor/${draft.id}`}
                      onClick={onClose}
                      className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-clay-dark hover:underline hover:underline-offset-2"
                    >
                      Finish in editor <ArrowRight size={12} aria-hidden />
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
