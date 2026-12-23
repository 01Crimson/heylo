import { Ellipsis, Globe, MessageCircle, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Form, FormError, SelectField } from '@/components/forms';
import { Avatar } from '@/components/profile/Avatar';
import { Button, IconButton, Sheet } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { useProfile } from '@/hooks/useProfile';
import { deletePost, reportPost } from '@/services/posts';
import { block } from '@/services/social';
import { useSession } from '@/stores/session';
import type { Post } from '@/types/post';
import { REPORT_CATEGORIES } from '@/types/social';
import { timeAgo } from '@/utils/dates';
import { CommentsSheet } from './Comments';
import { Gallery } from './Gallery';
import { Reactions } from './Reactions';

const LONG = 280;

/** `wide` lets photos reach the edges of the screen on phones. */
export function PostCard({ post, onGone, wide }: { post: Post; onGone: (post: Post) => void; wide?: boolean }) {
  const me = useSession((s) => s.uid);
  const profile = useProfile(post.author);
  const [menu, setMenu] = useState<'more' | 'report' | 'delete' | null>(null);
  const [talking, setTalking] = useState(false);
  const [comments, setComments] = useState(post.comments);
  const [whole, setWhole] = useState(false);
  const { pending, error, run } = useAction();
  const mine = post.author === me;
  const name = profile?.displayName ?? (profile === null ? 'Deleted account' : '…');
  const long = post.text.length > LONG && !whole;

  return (
    <article className="border-b border-line pb-1">
      <header className="flex items-center gap-2 py-2">
        <Link to={mine ? '/profile' : `/people/${post.author}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-full">
          <Avatar photo={profile?.photo ?? ''} name={name} size={38} />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{name}</span>
            <span className="text-note flex items-center gap-1.5 text-ink-2">
              {timeAgo(post.at)}
              {post.audience === 'everyone' ? <Globe size={13} aria-label="Everyone" /> : <UsersRound size={13} aria-label="Friends only" />}
            </span>
          </span>
        </Link>
        <IconButton icon={Ellipsis} label="Post options" className="bg-transparent! shadow-none! [backdrop-filter:none]! before:hidden" onClick={() => setMenu('more')} />
      </header>

      {post.flags >= 3 && mine && (
        <p className="mb-3 rounded-2xl bg-fill px-4 py-3 text-ink-2">Several people reported this post. It’s hidden until a moderator looks at it.</p>
      )}
      {post.text && (
        <p className={`mb-2.5 break-words whitespace-pre-wrap ${post.media.length === 0 && post.text.length < 90 ? 'text-[1.25rem] leading-snug font-semibold tracking-[-0.015em]' : 'text-body'}`}>
          {long ? `${post.text.slice(0, LONG).trimEnd()}… ` : post.text}
          {long && <button type="button" onClick={() => setWhole(true)} className="font-medium text-link">Show more</button>}
        </p>
      )}
      <Gallery post={post} {...(wide ? { className: '-mx-4 rounded-none md:mx-0 md:rounded-3xl' } : {})} />
      <Reactions key={post.id} post={post}>
        <button
          type="button"
          aria-label={comments > 0 ? `${comments} ${comments === 1 ? 'comment' : 'comments'}. Open` : 'Comment'}
          onClick={() => setTalking(true)}
          className="flex min-h-11 items-center gap-2 rounded-full px-2 font-semibold text-ink-2"
        >
          <MessageCircle size={22} aria-hidden="true" />
          {comments > 0 ? <span className="tabular-nums">{comments.toLocaleString()}</span> : 'Comment'}
        </button>
      </Reactions>
      <CommentsSheet post={post} open={talking} onClose={() => setTalking(false)} onCount={(change) => setComments((n) => Math.max(0, n + change))} />

      <Sheet open={menu === 'more'} onClose={() => setMenu(null)} title={mine ? 'Your post' : `Post by ${name}`}>
        <div className="flex flex-col gap-3">
          {mine ? (
            <Button size="lg" variant="danger" onClick={() => setMenu('delete')}>Delete post</Button>
          ) : (
            <>
              <Button size="lg" variant="danger" onClick={() => setMenu('report')}>Report post</Button>
              <Button size="lg" variant="danger" loading={pending} onClick={() => void run(async () => { await block(me, post.author, name); setMenu(null); onGone(post); })}>
                Block {name}
              </Button>
            </>
          )}
          <FormError>{error}</FormError>
        </div>
      </Sheet>
      <Sheet open={menu === 'delete'} onClose={() => setMenu(null)} title="Delete this post?">
        <p className="text-body mb-5 text-ink-2">It disappears for everyone. This can’t be undone.</p>
        <FormError>{error}</FormError>
        <Button size="lg" block variant="danger" loading={pending} onClick={() => void run(async () => { await deletePost(post); setMenu(null); onGone(post); })}>
          Delete
        </Button>
      </Sheet>
      <Sheet open={menu === 'report'} onClose={() => setMenu(null)} title="Report this post">
        <ReportForm post={post} onDone={() => { setMenu(null); onGone(post); }} />
      </Sheet>
    </article>
  );
}

function ReportForm({ post, onDone }: { post: Post; onDone: () => void }) {
  const me = useSession((s) => s.uid);
  const [category, setCategory] = useState('');
  const { pending, error, run } = useAction();
  return (
    <Form onSubmit={() => void run(async () => { await reportPost(me, post, category, ''); onDone(); })}>
      <SelectField label="What’s wrong with it?" placeholder="Choose" options={REPORT_CATEGORIES} value={category} onChange={setCategory} />
      <p className="text-note text-ink-3">Our moderators will see the post. The author isn’t told who reported it.</p>
      <FormError>{error}</FormError>
      <Button type="submit" size="lg" block variant="danger" loading={pending} disabled={!category}>Send report</Button>
    </Form>
  );
}
