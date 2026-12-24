import { useEffect, useMemo, useState } from 'react';
import { Check, Dices, Save, Sparkles } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import {
  AVATAR_ACCESSORIES,
  AVATAR_BACKGROUNDS,
  AVATAR_FACES,
  AVATAR_GLASSES,
  AVATAR_HAIR_COLORS,
  AVATAR_HAIR_STYLES,
  AVATAR_HATS,
  AVATAR_OUTFIT_COLORS,
  AVATAR_OUTFIT_STYLES,
  AVATAR_SKIN_TONES,
  avatarConfigToDataUrl,
  makeAvatarConfig,
  randomAvatarConfig,
} from '../../lib/avatarConfig';
import { cn } from '../../lib/utils';
import type { AvatarConfig } from '../../types';

type BuilderTab = 'character' | 'hair' | 'outfit' | 'extras';

const TABS: Array<{ id: BuilderTab; label: string }> = [
  { id: 'character', label: 'Character' },
  { id: 'hair', label: 'Hair' },
  { id: 'outfit', label: 'Outfit' },
  { id: 'extras', label: 'Extras' },
];

interface AvatarBuilderProps {
  open: boolean;
  onClose: () => void;
  name: string;
  initial?: AvatarConfig | null;
  onSave: (config: AvatarConfig, dataUrl: string) => void;
}

function SwatchGrid({
  label,
  colors,
  value,
  onChange,
}: {
  label: string;
  colors: Array<{ value: string; label: string }>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-[11.5px] font-semibold text-ink-soft">{label}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {colors.map((color) => {
          const active = activeColor(value, color.value);
          const dark = isDarkColor(color.value);
          return (
            <button
              key={color.value}
              type="button"
              title={color.label}
              aria-label={`${label}: ${color.label}`}
              aria-pressed={active}
              onClick={() => onChange(color.value)}
              className={cn(
                'relative flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-150 hover:scale-110 active:scale-95',
                active ? 'border-ink ring-2 ring-clay ring-offset-2 ring-offset-surface' : 'border-ink/15',
              )}
              style={{ backgroundColor: color.value }}
            >
              {active && (
                <Check size={14} strokeWidth={3} className={dark ? 'text-white' : 'text-ink'} aria-hidden />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function activeColor(a: string, b: string) {
  return a.toLowerCase() === b.toLowerCase();
}

function isDarkColor(hex: string): boolean {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return false;
  const num = parseInt(hex.slice(1), 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.52;
}

function OptionGrid<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-[11.5px] font-semibold text-ink-soft">{label}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={label}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={cn(
                'flex min-h-[40px] items-center justify-between gap-1.5 rounded-[10px] border px-3 py-2 text-left text-[11.5px] font-semibold leading-tight transition-all duration-150 active:scale-[0.98]',
                active
                  ? 'border-ink bg-ink text-surface shadow-sm'
                  : 'border-line bg-surface text-ink-soft hover:-translate-y-px hover:border-line-strong hover:text-ink',
              )}
            >
              <span>{option.label}</span>
              {active && <Check size={12} strokeWidth={3} className="shrink-0" aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function AvatarBuilder({ open, onClose, name, initial, onSave }: AvatarBuilderProps) {
  const fallback = useMemo(() => initial ?? makeAvatarConfig(name || 'Student'), [initial, name]);
  const [tab, setTab] = useState<BuilderTab>('character');
  const [config, setConfig] = useState<AvatarConfig>(fallback);

  useEffect(() => {
    if (open) {
      setConfig(fallback);
      setTab('character');
    }
  }, [open, fallback]);

  const patch = (next: Partial<AvatarConfig>) => setConfig((current) => ({ ...current, ...next }));

  const handleSave = () => {
    onSave(config, avatarConfigToDataUrl(config));
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Avatar studio"
      title="Build your character"
      maxWidth="lg"
      bodyClassName="sm:px-6"
    >
      <div className="grid gap-5 md:grid-cols-[220px_minmax(0,1fr)]">
        {/* Preview rail */}
        <div className="flex flex-col items-center gap-3 rounded-[16px] border border-line bg-paper p-4 md:sticky md:top-0 md:self-start">
          <div className="animate-scale-in rounded-full border-4 border-surface bg-surface shadow-lift">
            <Avatar config={config} name={name || 'Your avatar'} size={156} />
          </div>
          <div className="text-center">
            <p className="font-display text-[15px] font-bold leading-tight tracking-[-0.02em] text-ink">
              {name || 'Your avatar'}
            </p>
            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
              {config.hairStyle} · {config.outfitStyle}
            </p>
          </div>
          <div className="flex w-full flex-col gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Dices size={14} aria-hidden />}
              onClick={() => setConfig(randomAvatarConfig(config))}
              className="w-full"
            >
              Surprise me
            </Button>
            <Button
              variant="primary"
              size="md"
              icon={<Save size={15} aria-hidden />}
              onClick={handleSave}
              className="w-full"
            >
              Save avatar
            </Button>
          </div>
          <p className="flex items-center gap-1.5 text-center text-[10.5px] leading-snug text-muted">
            <Sparkles size={11} className="shrink-0 text-clay" aria-hidden />
            Mix elements until it feels like you.
          </p>
        </div>

        {/* Editor */}
        <div className="min-w-0">
          <div
            role="tablist"
            aria-label="Avatar categories"
            className="grid grid-cols-4 gap-1 rounded-[12px] border border-line bg-paper p-1"
          >
            {TABS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    'h-9 rounded-[8px] px-2 text-[11.5px] font-semibold leading-none transition-all duration-150',
                    active
                      ? 'bg-ink text-surface shadow-sm'
                      : 'text-ink-soft hover:bg-surface hover:text-ink',
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div key={tab} className="mt-4 animate-fade-up space-y-5">
            {tab === 'character' && (
              <>
                <OptionGrid
                  label="Face shape"
                  options={AVATAR_FACES}
                  value={config.face}
                  onChange={(face) => patch({ face })}
                />
                <SwatchGrid
                  label="Skin tone"
                  colors={AVATAR_SKIN_TONES}
                  value={config.skinTone}
                  onChange={(skinTone) => patch({ skinTone })}
                />
                <SwatchGrid
                  label="Backdrop"
                  colors={AVATAR_BACKGROUNDS}
                  value={config.background}
                  onChange={(background) => patch({ background })}
                />
              </>
            )}

            {tab === 'hair' && (
              <>
                <OptionGrid
                  label="Hair style"
                  options={AVATAR_HAIR_STYLES}
                  value={config.hairStyle}
                  onChange={(hairStyle) => patch({ hairStyle })}
                />
                <SwatchGrid
                  label="Hair colour"
                  colors={AVATAR_HAIR_COLORS}
                  value={config.hairColor}
                  onChange={(hairColor) => patch({ hairColor })}
                />
              </>
            )}

            {tab === 'outfit' && (
              <>
                <OptionGrid
                  label="Outfit style"
                  options={AVATAR_OUTFIT_STYLES}
                  value={config.outfitStyle}
                  onChange={(outfitStyle) => patch({ outfitStyle })}
                />
                <SwatchGrid
                  label="Outfit colour"
                  colors={AVATAR_OUTFIT_COLORS}
                  value={config.outfitColor}
                  onChange={(outfitColor) => patch({ outfitColor })}
                />
              </>
            )}

            {tab === 'extras' && (
              <>
                <OptionGrid
                  label="Headwear"
                  options={AVATAR_HATS}
                  value={config.hat}
                  onChange={(hat) => patch({ hat })}
                />
                <OptionGrid
                  label="Eyewear"
                  options={AVATAR_GLASSES}
                  value={config.glasses}
                  onChange={(glasses) => patch({ glasses })}
                />
                <OptionGrid
                  label="Accessory"
                  options={AVATAR_ACCESSORIES}
                  value={config.accessory}
                  onChange={(accessory) => patch({ accessory })}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
