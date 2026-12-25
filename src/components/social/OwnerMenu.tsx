import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { cn } from '../../lib/utils';

interface OwnerMenuProps {
  itemLabel: 'post' | 'reply';
  onEdit: () => void;
  onDelete: () => void;
  className?: string;
}

export function OwnerMenu({ itemLabel, onEdit, onDelete, className }: OwnerMenuProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!confirmOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setConfirmOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [confirmOpen]);

  return (
    <div
      ref={containerRef}
      onClick={(event) => event.stopPropagation()}
      className={cn('relative shrink-0', className)}
    >
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`More options for this ${itemLabel}`}
        className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
      >
        <MoreHorizontal size={16} aria-hidden />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+4px)] z-50 min-w-[144px] overflow-hidden rounded-[12px] border border-line bg-surface p-1 shadow-pop animate-pop"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onEdit();
            }}
            className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] font-semibold text-ink transition-colors hover:bg-surface-2"
          >
            <Pencil size={14} aria-hidden />
            Edit
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              setConfirmOpen(true);
            }}
            className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] font-semibold text-danger transition-colors hover:bg-danger-soft/70"
          >
            <Trash2 size={14} aria-hidden />
            Delete
          </button>
        </div>
      )}

      {confirmOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Cancel"
              tabIndex={-1}
              onClick={() => setConfirmOpen(false)}
              className="absolute inset-0 h-full w-full cursor-default bg-black/60 backdrop-blur-[2px] animate-fade-in"
            />
            <div
              role="alertdialog"
              aria-modal="true"
              aria-label={`Delete ${itemLabel}?`}
              className="relative z-10 w-full max-w-[300px] overflow-hidden rounded-[22px] border border-line bg-surface text-center shadow-pop animate-scale-in"
            >
              <div className="px-6 pb-5 pt-7">
                <h3 className="text-[15.5px] font-bold leading-snug tracking-[-0.02em] text-ink">
                  Delete {itemLabel}?
                </h3>
                <p className="mt-1.5 text-pretty text-[12.5px] leading-relaxed text-muted">
                  This can’t be undone and will remove it from your {itemLabel === 'post' ? 'feed and profile' : 'thread'}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  onDelete();
                }}
                className="w-full border-t border-line py-3.5 text-[13.5px] font-bold leading-none text-danger transition-colors hover:bg-danger-soft/50"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="w-full border-t border-line py-3.5 text-[13.5px] font-medium leading-none text-ink-soft transition-colors hover:bg-surface-2/70 hover:text-ink"
              >
                Cancel
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
