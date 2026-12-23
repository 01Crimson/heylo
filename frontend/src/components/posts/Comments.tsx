import { Ellipsis, MessageCircle, SendHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { FormError, SelectField } from '@/components/forms';
import { Avatar } from '@/components/profile/Avatar';
import { Button, Sheet, Skeleton } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { useProfile } from '@/hooks/useProfile';
import { addComment, deleteComment, loadComments, reportComment } from '@/services/posts';
import { useSession } from '@/stores/session';
import type { Comment, Post } from '@/types/post';
import { REPORT_CATEGORIES } from '@/types/social';
import { timeAgo } from '@/utils/dates';

const PAGE = 20;

export function CommentsSheet({ post, open, onClose, onCount }: { post: Post; open: boolean; onClose: () => void; onCount: (change: number) => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Comments">
      <Comments post={post} onCount={onCount} />
    </Sheet>
  );
}

export function Comments({ post, onCount }: { post: Post; onCount: (change: number) => void }) {
  const me = useSession((s) => s.uid);
  const [list, setList] = useState<Comment[] | null>(null);
  const [count, setCount] = useState(PAGE);
  const [text, setText] = useState('');
  const loading = useAction();
  const { pending, error, run } = useAction();
  const { run: load } = loading;

  useEffect(() => {
    let current = true;
    void load(async () => {
      const found = await loadComments(post, count);
      if (current) setList(found);
    });
    return () => {
      current = false;
    };
    // Only for another post or a longer list: my own changes are applied here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id, count, load]);

  const send = () =>
    void run(async () => {
      if (!text.trim()) return;
      const added = await addComment(me, post, text);
      setText('');
      setList((now) => [...(now ?? []), added]);
      onCount(1);
    });

  return (
    <div>
      <FormError>{loading.error}</FormError>
      {!list && !loading.error && <Skeleton className="h-14 rounded-2xl!" />}
      {list && list.length >= count && count < 50 && (
        <Button variant="plain" onClick={() => setCount(50)}>Show earlier comments</Button>
      )}
      {list?.length === 0 && (
        <p className="flex flex-col items-center gap-2 py-8 text-ink-2"><MessageCircle size={26} aria-hidden="true" /> No comments yet. Say something nice.</p>
      )}
      <ul className="space-y-3">
        {list?.map((comment) => (
          <Row
            key={comment.id}
            post={post}
            comment={comment}
            onGone={() => {
              setList((now) => now?.filter((c) => c.id !== comment.id) ?? null);
              onCount(-1);
            }}
          />
        ))}
      </ul>
      <FormError>{error}</FormError>
      <form className="sticky bottom-0 mt-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea
          aria-label="Write a comment"
          rows={1}
          maxLength={500}
          placeholder="Write a comment"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="field-sizing-content max-h-28 min-h-11 min-w-0 flex-1 resize-none rounded-3xl border border-line bg-[var(--glass-solid)] px-4 py-2.5"
        />
        <button type="submit" aria-label="Send comment" disabled={pending || !text.trim()} className="cta grid size-11 shrink-0 place-items-center rounded-full disabled:opacity-50">
          <SendHorizontal size={17} aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}

function Row({ post, comment, onGone }: { post: Post; comment: Comment; onGone: () => void }) {
  const me = useSession((s) => s.uid);
  const profile = useProfile(comment.author);
  const [menu, setMenu] = useState(false);
  const [category, setCategory] = useState('');
  const [sent, setSent] = useState(false);
  const { pending, error, run } = useAction();
  const mine = comment.author === me;
  const name = profile?.displayName ?? (profile === null ? 'Deleted account' : '…');
  return (
    <li>
      <div className="flex items-start gap-2.5">
        <Link to={mine ? '/profile' : `/people/${comment.author}`} aria-label={name} className="rounded-full"><Avatar photo={profile?.photo ?? ''} name={name} size={34} /></Link>
        <div className="min-w-0 flex-1">
          <div className="inline-block max-w-full rounded-2xl bg-fill px-3.5 py-2">
            <p className="text-[0.875rem] font-semibold">{name}</p>
            <p className="break-words whitespace-pre-wrap">{comment.text}</p>
          </div>
          <p className="text-note px-3 text-ink-3">{timeAgo(comment.at)}</p>
        </div>
        <button type="button" aria-label={`Options for the comment by ${name}`} aria-expanded={menu} onClick={() => setMenu(!menu)} className="grid size-10 place-items-center rounded-full text-ink-2">
          <Ellipsis size={18} aria-hidden="true" />
        </button>
      </div>
      {menu && (
        <div className="mt-2 ml-11 space-y-3">
          {(mine || post.author === me) && (
            <Button variant="danger" loading={pending} onClick={() => void run(async () => { await deleteComment(me, post, comment); onGone(); })}>Delete comment</Button>
          )}
          {!mine && (sent ? <p className="text-ink-2">Thanks. Our moderators will look at it.</p> : (
            <>
              <SelectField label="Report this comment" placeholder="What’s wrong with it?" options={REPORT_CATEGORIES} value={category} onChange={setCategory} />
              <Button variant="danger" loading={pending} disabled={!category} onClick={() => void run(async () => { await reportComment(me, post, comment, category); setSent(true); })}>Send report</Button>
            </>
          ))}
          <FormError>{error}</FormError>
        </div>
      )}
    </li>
  );
}
