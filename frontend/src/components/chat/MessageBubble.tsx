import { AnimatePresence, motion } from 'framer-motion';
import { SmilePlus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { look } from '@/components/posts/Reactions';
import { FullScreen, IconButton } from '@/components/ui';
import { errorMessage } from '@/services/errors';
import { picture } from '@/services/posts';
import { reactToMessage } from '@/services/social';
import { useSession } from '@/stores/session';
import { REACTIONS, type ReactionKind } from '@/types/post';
import type { Message } from '@/types/social';
import { tapFeedback } from '@/utils/haptics';
import { spring } from '@/utils/motion';

interface MessageBubbleProps {
  chat: string;
  message: Message;
  mine: boolean;
  canReact: boolean;
  name: string;
  onError: (text: string) => void;
}

export function MessageBubble({ chat, message, mine, canReact, name, onError }: MessageBubbleProps) {
  const me = useSession((s) => s.uid);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const my = message.reactions[me];
  const kinds = Object.entries(message.reactions);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const choose = (kind: ReactionKind) => {
    tapFeedback();
    setOpen(false);
    reactToMessage(me, chat, message.id, my === kind ? null : kind).catch((e: unknown) => onError(errorMessage(e)));
  };

  return (
    <div ref={box} className={`relative ${kinds.length > 0 ? 'mb-3.5' : ''}`} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <div className={`flex items-center gap-1 ${mine ? 'flex-row-reverse' : ''}`}>
        <div className="relative max-w-[78%]" onDoubleClick={() => canReact && choose('love')}>
          {message.photo > 0 && <Photo place={`conversations/${chat}/messages/${message.id}`} ratio={message.photo} alt={mine ? 'Photo you sent' : `Photo from ${name}`} />}
          {message.text && <p className={`w-fit rounded-3xl px-3.5 py-2 text-left break-words whitespace-pre-wrap ${mine ? 'cta ml-auto' : 'bg-fill'}`}>{message.text}</p>}
          {kinds.length > 0 && (
            <span className={`absolute -bottom-3.5 flex rounded-full border border-line bg-[var(--glass-solid)] px-1.5 text-[0.9375rem] leading-6 ${mine ? 'right-2' : 'left-2'}`}>
              {kinds.map(([uid, kind]) => (
                <span key={uid} role="img" aria-label={`${uid === me ? 'You' : name}: ${look(kind).label}`}>{look(kind).emoji}</span>
              ))}
            </span>
          )}
        </div>
        {canReact && (
          <button type="button" aria-label="React to this message" aria-expanded={open} onClick={() => setOpen(!open)} className="grid size-9 shrink-0 place-items-center rounded-full text-ink-3">
            <SmilePlus size={17} aria-hidden="true" />
          </button>
        )}
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            role="group"
            aria-label="Choose a reaction"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={spring.snappy}
            className={`mt-1 flex w-fit gap-0.5 rounded-full border border-line bg-[var(--glass-solid)] p-1 ${mine ? 'ml-auto' : ''}`}
          >
            {REACTIONS.map((r) => (
              <button key={r.kind} type="button" aria-label={r.label} aria-pressed={my === r.kind} onClick={() => choose(r.kind)} className={`grid size-11 place-items-center rounded-full text-[1.5rem] leading-none ${my === r.kind ? 'bg-fill' : ''}`}>
                {r.emoji}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Photo({ place, ratio, alt }: { place: string; ratio: number; alt: string }) {
  const [source, setSource] = useState('');
  const [failed, setFailed] = useState(false);
  const [large, setLarge] = useState(false);
  useEffect(() => {
    let current = true;
    void picture(place).then((data) => current && setSource(data)).catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [place]);
  return (
    <>
      <button type="button" aria-label={`${alt}. Open`} disabled={!source} onClick={() => setLarge(true)} style={{ aspectRatio: ratio, width: Math.min(230, 300 * ratio) }} className="mb-1 block max-w-full overflow-clip rounded-2xl bg-fill">
        {source ? <img src={source} alt="" className="size-full object-cover" /> : failed ? <span className="text-note p-3 text-ink-2">This photo couldn’t be loaded</span> : <span className="block size-full animate-pulse bg-fill" />}
      </button>
      {large && (
        <FullScreen label={alt} onClose={() => setLarge(false)}>
          <img src={source} alt={alt} className="size-full object-contain" />
          <IconButton icon={X} label="Close photo" className="absolute! top-[calc(var(--safe-t)+0.75rem)] right-4 text-white!" onClick={() => setLarge(false)} />
        </FullScreen>
      )}
    </>
  );
}
