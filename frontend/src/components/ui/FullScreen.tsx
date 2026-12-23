import { useEffect, useRef, type ReactNode } from 'react';
import { cx } from '@/utils/cx';

/** Covers the whole screen, for the camera, stories and live videos. Esc and Back close it. */
export function FullScreen({ label, onClose, className, children }: { label: string; onClose: () => void; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => {
        if (event.target !== ref.current) return;
        event.preventDefault();
        onClose();
      }}
      className={cx('over-video fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-black text-white outline-none', className)}
    >
      {children}
    </dialog>
  );
}
