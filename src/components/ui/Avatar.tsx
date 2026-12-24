import { useEffect, useMemo, useState } from 'react';
import { avatarConfigToDataUrl } from '../../lib/avatarConfig';
import { cn, initials } from '../../lib/utils';
import type { AvatarConfig } from '../../types';

interface AvatarProps {
  src?: string | null;
  config?: AvatarConfig | null;
  name: string;
  size?: number;
  className?: string;
  ring?: boolean;
  alt?: string;
}

/** Renders a composable avatar config as an image (usable in DOM, canvas and share cards). */
export function AvatarArt({
  config,
  size = 96,
  alt = '',
  className,
}: {
  config: AvatarConfig;
  size?: number;
  alt?: string;
  className?: string;
}) {
  const url = useMemo(() => avatarConfigToDataUrl(config), [config]);
  return (
    <img
      src={url}
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      className={cn('h-full w-full object-cover', className)}
    />
  );
}

export function Avatar({ src, config, name, size = 40, className, ring = false, alt }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showConfig = Boolean(config);
  const showImage = Boolean(src) && !failed;
  const configUrl = useMemo(() => (config ? avatarConfigToDataUrl(config) : null), [config]);

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-clay-soft font-display text-[0.7em] font-bold text-ink',
        ring && 'ring-2 ring-surface',
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.36)) }}
      title={name}
      data-avatar={showConfig ? 'config' : showImage ? 'image' : 'initials'}
    >
      {showConfig ? (
        <img
          src={configUrl ?? undefined}
          alt={alt ?? name}
          width={size}
          height={size}
          loading="lazy"
          draggable={false}
          className="h-full w-full object-cover"
        />
      ) : showImage ? (
        <img
          src={src ?? undefined}
          alt={alt ?? name}
          width={size}
          height={size}
          loading="lazy"
          draggable={false}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
    </span>
  );
}
