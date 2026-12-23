import { AnimatePresence, motion } from 'framer-motion';
import { Heart } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PersonRow } from '@/components/profile/PersonRow';
import { ListGroup, Sheet, Skeleton } from '@/components/ui';
import { errorMessage } from '@/services/errors';
import { myReaction, react, whoReacted } from '@/services/posts';
import { useSession } from '@/stores/session';
import { REACTIONS, type Post, type ReactionKind } from '@/types/post';
import { tapFeedback } from '@/utils/haptics';
import { spring } from '@/utils/motion';

export const look = (kind: ReactionKind) => REACTIONS.find((r) => r.kind === kind) ?? REACTIONS[0];

export function Reactions({ post, children }: { post: Post; children?: ReactNode }) {
  const me = useSession((s) => s.uid);
  const [mine, setMine] = useState<ReactionKind | null>(null);
  const [counts, setCounts] = useState(post.reactions);
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState(false);
  const [problem, setProblem] = useState('');
  const area = useRef<HTMLDivElement>(null);
  const saving = useRef(Promise.resolve());

  useEffect(() => {
    let current = true;
    void myReaction(me, post).then((kind) => current && setMine(kind)).catch(() => {});
    return () => {
      current = false;
    };
    // Only when a different post is shown: later changes are tracked here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, post.id]);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!area.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const choose = (kind: ReactionKind) => {
    tapFeedback();
    setOpen(false);
    setProblem('');
    const next = mine === kind ? null : kind;
    const before = { mine, counts };
    // Shown at once, and taken back if saving fails.
    setMine(next);
    setCounts({
      ...counts,
      ...(mine ? { [mine]: Math.max(0, counts[mine] - 1) } : {}),
      ...(next ? { [next]: counts[next] + 1 } : {}),
    });
    // One after another, so quick taps cannot overtake each other.
    saving.current = saving.current
      .then(() => react(me, post, next))
      .catch((error: unknown) => {
        setMine(before.mine);
        setCounts(before.counts);
        setProblem(errorMessage(error));
      });
  };

  const total = REACTIONS.reduce((sum, r) => sum + counts[r.kind], 0);
  const used = REACTIONS.filter((r) => counts[r.kind] > 0).sort((a, b) => counts[b.kind] - counts[a.kind]);

  return (
    <div ref={area} className="relative flex items-center gap-1" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={mine ? `Your reaction: ${look(mine).label}. Change it` : 'React'}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 items-center gap-2 rounded-full px-2 font-semibold"
      >
        {mine ? (
          <motion.span key={mine} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={spring.snappy} className="text-[1.375rem] leading-none" aria-hidden="true">
            {look(mine).emoji}
          </motion.span>
        ) : (
          <Heart size={22} className="text-ink-2" aria-hidden="true" />
        )}
        <span className={mine ? 'text-ink' : 'text-ink-2'}>{mine ? look(mine).label : 'React'}</span>
      </button>
      {children}

      {total > 0 && (
        <button type="button" onClick={() => setPeople(true)} aria-label={`${total} ${total === 1 ? 'reaction' : 'reactions'}. See who reacted`} className="ml-auto flex min-h-11 items-center gap-1.5 rounded-full px-2 text-ink-2">
          <span aria-hidden="true" className="flex -space-x-1">
            {used.map((r) => <span key={r.kind}>{r.emoji}</span>)}
          </span>
          <span className="tabular-nums">{total.toLocaleString()}</span>
        </button>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            role="group"
            aria-label="Choose a reaction"
            initial={{ opacity: 0, y: 10, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.92 }}
            transition={spring.snappy}
            className="glass dense absolute bottom-12 left-0 z-20 flex origin-bottom-left gap-1 rounded-full p-1.5"
          >
            {REACTIONS.map((r, i) => (
              <motion.button
                key={r.kind}
                type="button"
                autoFocus={i === 0}
                aria-label={r.label}
                aria-pressed={mine === r.kind}
                title={r.label}
                initial={{ y: 14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                whileHover={{ scale: 1.22, y: -4 }}
                whileTap={{ scale: 0.9 }}
                transition={{ ...spring.snappy, delay: i * 0.03 }}
                onClick={() => choose(r.kind)}
                className={`grid size-12 place-items-center rounded-full text-[1.75rem] leading-none ${mine === r.kind ? 'bg-fill' : ''}`}
              >
                {r.emoji}
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      {problem && <p role="alert" className="text-note text-bad">{problem}</p>}
      <Sheet open={people} onClose={() => setPeople(false)} title="Reactions">
        <WhoReacted post={post} />
      </Sheet>
    </div>
  );
}

function WhoReacted({ post }: { post: Post }) {
  const [list, setList] = useState<{ uid: string; kind: ReactionKind }[] | null>(null);
  useEffect(() => void whoReacted(post).then(setList).catch(() => setList([])), [post]);
  if (!list) return <Skeleton className="h-16 rounded-3xl!" />;
  return (
    <ListGroup>
      {list.map(({ uid, kind }) => (
        <PersonRow key={uid} uid={uid}>
          <span role="img" aria-label={look(kind).label} className="text-[1.375rem]">{look(kind).emoji}</span>
        </PersonRow>
      ))}
    </ListGroup>
  );
}
