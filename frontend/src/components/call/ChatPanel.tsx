import { motion } from 'framer-motion';
import { SendHorizontal, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { IconButton } from '@/components/ui';
import { useNow } from '@/hooks/useNow';
import { useCall } from '@/stores/call';
import { spring } from '@/utils/motion';

const time = (at: number) =>
  new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const EMOJI = ['👋', '😂', '😍', '👍', '🔥', '🎉'];

export function ChatPanel() {
  const { chat, say, typing, openChat, otherTypingAt, other } = useCall();
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const lastTyping = useRef(0);
  const isTyping = useNow() - otherTypingAt < 3500;

  useEffect(() => void end.current?.scrollIntoView({ block: 'end' }), [chat.length, isTyping]);

  const send = (value: string) => {
    if (!value.trim()) return;
    if (say(value)) {
      setText('');
      setProblem('');
    } else setProblem('Slow down a little, then try again.');
  };

  return (
    <motion.section
      aria-label="Chat"
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 40, opacity: 0 }}
      transition={spring.smooth}
      className="glass absolute inset-x-3 bottom-[calc(var(--safe-b)+0.75rem)] z-20 flex max-h-[min(26rem,62dvh)] flex-col rounded-[1.75rem] text-white md:right-6 md:left-auto md:w-96"
      onKeyDown={(event) => event.key === 'Escape' && openChat(false)}
    >
      <header className="flex items-center justify-between py-2 pr-2 pl-5">
        <h2 className="text-headline">Chat</h2>
        <IconButton icon={X} label="Close chat" className="bg-transparent! text-white! shadow-none!" onClick={() => openChat(false)} />
      </header>
      <div className="min-h-24 flex-1 space-y-2 overflow-y-auto overscroll-contain px-4" aria-live="polite">
        {chat.length === 0 && (
          <p className="py-4 text-center text-[0.875rem] text-white/80">
            Messages disappear when the call ends.
          </p>
        )}
        {chat.map((line) => (
          <div key={line.id} className={line.mine ? 'text-right' : ''}>
            <p
              className={`inline-block max-w-[85%] rounded-2xl px-3.5 py-2 text-left text-[0.9375rem] break-words ${line.mine ? 'cta' : 'bg-black/45'}`}
            >
              {line.text}
              <span className="ml-2 text-[0.6875rem] text-white/75">{time(line.at)}</span>
            </p>
          </div>
        ))}
        {isTyping && <p className="text-[0.875rem] text-white/80">{other?.displayName} is typing…</p>}
        <div ref={end} />
      </div>
      {problem && (
        <p role="alert" className="px-5 pt-1 text-[0.875rem] text-[#fda4af]">
          {problem}
        </p>
      )}
      <div className="flex justify-center gap-1 px-3 pt-1">
        {EMOJI.map((emoji) => (
          <button key={emoji} type="button" aria-label={`Send ${emoji}`} onClick={() => send(emoji)} className="size-11 rounded-full text-xl active:bg-white/15">
            {emoji}
          </button>
        ))}
      </div>
      <form
        className="flex items-center gap-2 p-3 pt-1"
        onSubmit={(event) => {
          event.preventDefault();
          send(text);
        }}
      >
        <input
          aria-label="Message"
          autoFocus
          autoComplete="off"
          maxLength={500}
          placeholder="Message"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            if (Date.now() - lastTyping.current > 2000) {
              lastTyping.current = Date.now();
              typing();
            }
          }}
          className="min-h-11 min-w-0 flex-1 rounded-full bg-black/40 px-4 text-base text-white placeholder:text-white/70"
        />
        <button type="submit" aria-label="Send" className="cta grid size-11 shrink-0 place-items-center rounded-full">
          <SendHorizontal size={18} aria-hidden="true" />
        </button>
      </form>
    </motion.section>
  );
}
