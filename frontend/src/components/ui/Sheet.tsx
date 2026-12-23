import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { spring } from '@/utils/motion';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

/** Floating bottom sheet. Drag the handle down, tap outside, or press Esc to close. */
export function Sheet({ open, ...rest }: SheetProps) {
  return <AnimatePresence>{open && <SheetDialog {...rest} />}</AnimatePresence>;
}

function SheetDialog({ onClose, title, children }: Omit<SheetProps, 'open'>) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const drag = useDragControls();

  // A native modal dialog traps focus and makes the page behind it inert.
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent text-ink outline-none backdrop:bg-transparent"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/45"
      />
      <motion.div
        initial={{ y: '110%' }}
        animate={{ y: 0 }}
        exit={{ y: '110%' }}
        transition={spring.smooth}
        drag="y"
        dragListener={false}
        dragControls={drag}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.04, bottom: 0.9 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 110 || info.velocity.y > 500) onClose();
        }}
        style={{ '--glass-blur': '34px' } as never}
        className="glass dense absolute inset-x-3 bottom-[calc(var(--safe-b)+0.75rem)] mx-auto flex max-h-[85dvh] max-w-md flex-col rounded-[2rem]"
      >
        <div
          onPointerDown={(event) => drag.start(event)}
          className="flex h-7 shrink-0 cursor-grab touch-none items-center justify-center"
        >
          <span className="h-1.5 w-10 rounded-full bg-ink-3/60" />
        </div>
        <div className="overflow-y-auto overscroll-contain px-6 pt-1 pb-6">
          <h2 id={titleId} className="mb-3 text-[1.375rem] font-bold tracking-[-0.02em]">
            {title}
          </h2>
          {children}
        </div>
      </motion.div>
    </dialog>
  );
}
