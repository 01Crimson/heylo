import { useEffect, useRef } from 'react';
import { cx } from '@/utils/cx';

interface VideoProps {
  stream: MediaStream | null;
  muted?: boolean;
  mirrored?: boolean;
  fit?: 'cover' | 'contain';
  className?: string;
  label: string;
}

export function Video({ stream, muted, mirrored, fit = 'cover', className, label }: VideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.srcObject = stream;
    if (stream) void video.play().catch(() => {});
    return () => {
      video.srcObject = null;
    };
  }, [stream]);
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      aria-label={label}
      className={cx('size-full', fit === 'cover' ? 'object-cover' : 'object-contain', mirrored && '-scale-x-100', className)}
    />
  );
}
