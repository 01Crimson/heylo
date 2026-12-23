import { AnimatePresence, motion } from 'framer-motion';
import { Heart, SendHorizontal } from 'lucide-react';
import { useCallback, useState } from 'react';
import type { LiveLine } from '@/services/live';

/** The comments and hearts on top of a live video, for the host and for viewers. */
export function useLiveChat() {
  const [lines, setLines] = useState<LiveLine[]>([]);
  const [hearts, setHearts] = useState<number[]>([]);
  const onLine = useCallback((line: LiveLine) => setLines((now) => [...now, line].slice(-60)), []);
  const onHeart = useCallback(() => setHearts((now) => [...now, Math.random()].slice(-12)), []);
  const gone = (id: number) => setHearts((now) => now.filter((h) => h !== id));
  return { lines, hearts, onLine, onHeart, gone };
}

interface LiveOverlayProps {
  chat: ReturnType<typeof useLiveChat>;
  onSay: (text: string) => void;
  onHeart?: () => void;
}

export function LiveOverlay({ chat, onSay, onHeart }: LiveOverlayProps) {
  const [text, setText] = useState('');
  return (
    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-4 pt-16 pb-[calc(var(--safe-b)+0.875rem)]">
      <ul aria-live="polite" aria-label="Live chat" className="flex max-h-52 flex-col-reverse gap-1.5 overflow-y-auto pt-8 [mask-image:linear-gradient(transparent,#000_2rem)]">
        {chat.lines.toReversed().map((line) => (
          <li key={line.id} className="break-words"><strong>{line.name}</strong> {line.text}</li>
        ))}
      </ul>
      <form
        className="mt-3 flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          onSay(text);
          setText('');
        }}
      >
        <input aria-label="Comment" placeholder="Say something" maxLength={200} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} className="min-h-11 min-w-0 flex-1 rounded-full bg-white/20 px-4 text-white placeholder:text-white/80" />
        <button type="submit" aria-label="Send" className="cta grid size-11 shrink-0 place-items-center rounded-full"><SendHorizontal size={17} aria-hidden="true" /></button>
        {onHeart && (
          <button type="button" aria-label="Send a heart" onClick={onHeart} className="grid size-11 shrink-0 place-items-center rounded-full bg-white/20"><Heart size={20} fill="#fb7185" stroke="#fb7185" aria-hidden="true" /></button>
        )}
      </form>
      <div className="pointer-events-none absolute right-6 bottom-20" aria-hidden="true">
        <AnimatePresence>
          {chat.hearts.map((id) => (
            <motion.span key={id} className="absolute right-0 bottom-0 text-3xl" initial={{ y: 0, opacity: 1, scale: 0.6 }} animate={{ y: -220, x: (id - 0.5) * 60, opacity: 0, scale: 1.2 }} transition={{ duration: 1.8, ease: 'easeOut' }} onAnimationComplete={() => chat.gone(id)}>
              ❤️
            </motion.span>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
