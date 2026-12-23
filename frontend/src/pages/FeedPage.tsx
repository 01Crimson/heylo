import { Newspaper, Plus, RefreshCw, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { FormError } from '@/components/forms';
import { Composer, ComposerBar } from '@/components/posts/Composer';
import { PostCard } from '@/components/posts/PostCard';
import { Button, IconButton, SegmentedControl, Skeleton, Spinner, StateView } from '@/components/ui';
import { Bell } from '@/components/profile/Bell';
import { StoryTray } from '@/components/stories/StoryTray';
import { useAction } from '@/hooks/useAction';
import { PageHeader } from '@/layouts/PageHeader';
import { friendsFeed, publicFeed, type FeedPage as Page } from '@/services/posts';
import { useSession } from '@/stores/session';
import { useSocial } from '@/stores/social';
import type { Audience, Post } from '@/types/post';

export default function FeedPage() {
  const navigate = useNavigate();
  const me = useSession((s) => s.uid);
  const { friendships, blocked, ready } = useSocial();
  const [tab, setTab] = useState<Audience>('everyone');
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [more, setMore] = useState<Page['more']>(null);
  const [writing, setWriting] = useState(false);
  const [round, setRound] = useState(0);
  const { error, run } = useAction();
  const older = useAction();
  const end = useRef<HTMLDivElement>(null);
  // Text keys: the lists themselves are new arrays on every change.
  const friends = friendships.filter((f) => f.state === 'accepted').map((f) => f.other).join();
  const hidden = blocked.map((b) => b.uid).join();

  useEffect(() => {
    if (!ready) return;
    let current = true;
    void run(async () => {
      const page = tab === 'everyone'
        ? await publicFeed(me, new Set(hidden.split(',')))
        : await friendsFeed(me, friends ? friends.split(',') : []);
      if (!current) return;
      setPosts(page.posts);
      setMore(() => page.more);
    });
    return () => {
      current = false;
    };
  }, [me, tab, friends, hidden, ready, round, run]);

  const { pending: loadingMore, run: runMore } = older;
  useEffect(() => {
    const element = end.current;
    if (!element || !more || loadingMore) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      void runMore(async () => {
        const page = await more();
        setPosts((list) => [...(list ?? []), ...page.posts.filter((p) => !list?.some((q) => q.id === p.id))]);
        setMore(() => page.more);
      });
    }, { rootMargin: '600px' });
    observer.observe(element);
    return () => observer.disconnect();
  }, [more, loadingMore, runMore]);

  const remove = (gone: Post) => setPosts((list) => list?.filter((p) => p.id !== gone.id) ?? null);

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title="Feed"
        action={
          <>
            <IconButton icon={RefreshCw} label="Refresh" onClick={() => { setPosts(null); setRound(round + 1); }} />
            <IconButton icon={Search} label="Search people" onClick={() => void navigate('/search')} />
            <Bell />
            <IconButton icon={Plus} label="New post" className="cta" onClick={() => setWriting(true)} />
          </>
        }
      />
      <StoryTray round={round} />
      <div className="mt-3"><ComposerBar onOpen={() => setWriting(true)} /></div>
      <div className="mt-3">
        <SegmentedControl
          label="Show posts from"
          value={tab}
          options={[{ value: 'everyone', label: 'Everyone' }, { value: 'friends', label: 'Friends' }]}
          onChange={(next) => { setPosts(null); setMore(null); setTab(next); }}
        />
      </div>
      <div className="mt-2">
        <FormError>{error}</FormError>
        {!posts && !error && [0, 1].map((i) => (
          <div key={i} className="space-y-3 py-4">
            <Skeleton className="h-10 w-44" />
            <Skeleton className="aspect-[4/3] w-full rounded-3xl!" />
          </div>
        ))}
        {posts?.map((post) => <PostCard key={post.id} post={post} onGone={remove} wide />)}
        {posts?.length === 0 && !more && (
          <StateView icon={Newspaper} title={tab === 'friends' ? 'Nothing from friends yet' : 'No posts yet'} action={<Button onClick={() => setWriting(true)}>Write a post</Button>}>
            {tab === 'friends' ? 'Posts from you and your friends show up here.' : 'Be the first to share something.'}
          </StateView>
        )}
        <div ref={end} className="grid min-h-6 place-items-center py-3">
          {loadingMore && <Spinner />}
          {older.error && more && <Button onClick={() => setMore(() => more)}>Try again</Button>}
        </div>
      </div>
      <Composer
        open={writing}
        onClose={() => setWriting(false)}
        onPosted={(post) => {
          setWriting(false);
          setPosts((list) => [post, ...(list ?? [])]);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
