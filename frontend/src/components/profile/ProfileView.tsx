import { Grid3x3, Images, Info, Play, Rows3, SquarePen, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { PostCard } from '@/components/posts/PostCard';
import { Still } from '@/components/posts/Still';
import { Chip, Sheet, Skeleton, StateView } from '@/components/ui';
import { countryFlag, countryName, GENDERS, STYLES } from '@/data/options';
import { timeline } from '@/services/posts';
import { useSession } from '@/stores/session';
import { REACTIONS, type Post } from '@/types/post';
import type { Profile } from '@/types/user';
import { cx } from '@/utils/cx';
import { Avatar } from './Avatar';

type Tab = 'grid' | 'list' | 'about';
const tabs: { value: Tab; label: string; icon: LucideIcon }[] = [
  { value: 'grid', label: 'Photo grid', icon: Grid3x3 },
  { value: 'list', label: 'Timeline', icon: Rows3 },
  { value: 'about', label: 'About', icon: Info },
];

interface ProfileViewProps {
  uid: string;
  profile: Profile;
  /** True for me and my friends: friends-only posts are shown too. */
  friendly: boolean;
  /** Only I can see how many friends I have. */
  friendCount?: number;
  onFriends?: () => void;
  actions: ReactNode;
  /** Change this to load the posts again. */
  round?: number;
  empty: ReactNode;
}

export function ProfileView({ uid, profile, friendly, friendCount, onFriends, actions, round = 0, empty }: ProfileViewProps) {
  const me = useSession((s) => s.uid);
  const [tab, setTab] = useState<Tab>('grid');
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [open, setOpen] = useState<Post | null>(null);

  useEffect(() => {
    let current = true;
    void timeline(me, uid, friendly).then((list) => current && setPosts(list)).catch(() => current && setPosts([]));
    return () => {
      current = false;
    };
  }, [me, uid, friendly, round]);

  const remove = (gone: Post) => {
    setOpen(null);
    setPosts((list) => list?.filter((p) => p.id !== gone.id) ?? null);
  };
  const reactions = posts?.reduce((sum, p) => sum + REACTIONS.reduce((n, r) => n + p.reactions[r.kind], 0), 0);
  const stats: { label: string; value: number | string | null | undefined; open?: (() => void) | undefined }[] = [
    { label: 'posts', value: posts && (posts.length >= 50 ? '50+' : posts.length) },
    ...(friendCount === undefined ? [] : [{ label: friendCount === 1 ? 'friend' : 'friends', value: friendCount, open: onFriends }]),
    { label: 'reactions', value: posts && reactions },
  ];
  const gender = GENDERS.find((g) => g.value === profile.gender)?.label;
  const facts = [profile.country && `${countryFlag(profile.country)} ${countryName(profile.country)}`, String(profile.age), gender].filter(Boolean);

  return (
    <>
      <section aria-label="Profile">
        <div className="flex items-center gap-6 md:gap-10">
          <span className="shrink-0 rounded-full bg-[conic-gradient(from_210deg,#0a4bd0,#2f7dff,#7ddcff,#2f7dff,#0a4bd0)] p-[3px]">
            <span className="block rounded-full bg-bg p-[3px]">
              <Avatar photo={profile.photo} name={profile.displayName} size={78} />
            </span>
          </span>
          <dl className="flex flex-1 justify-around text-center">
            {stats.map(({ label, value, open: press }) => (
              <div key={label} className="relative flex flex-col-reverse">
                <dt className="text-[0.875rem] text-ink-2">{label}</dt>
                <dd className="text-[1.1875rem] font-bold tabular-nums">
                  {value ?? '–'}
                  {press && <button type="button" aria-label="See your friends" onClick={press} className="absolute -inset-x-3 -inset-y-2 rounded-2xl" />}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <h2 className="mt-4 text-headline break-words">{profile.displayName}</h2>
        <p className="text-[0.9375rem] text-ink-2">{facts.join(' · ')}</p>
        {profile.bio && <p className="mt-1.5 break-words whitespace-pre-wrap">{profile.bio}</p>}
        <div className="mt-4 flex gap-2 [&>*]:flex-1">{actions}</div>
      </section>

      <div role="tablist" aria-label="Profile sections" className="mt-6 flex border-b border-line">
        {tabs.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={`tab-${value}`}
            aria-selected={tab === value}
            aria-controls="profile-panel"
            aria-label={label}
            title={label}
            onClick={() => setTab(value)}
            className={cx('-mb-px grid min-h-12 flex-1 place-items-center border-b-2', tab === value ? 'border-ink text-ink' : 'border-transparent text-ink-3')}
          >
            <Icon size={22} aria-hidden="true" />
          </button>
        ))}
      </div>

      <div role="tabpanel" id="profile-panel" aria-labelledby={`tab-${tab}`}>
        {tab === 'about' ? (
          <About profile={profile} />
        ) : !posts ? (
          <div className="mt-1 grid grid-cols-3 gap-1">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="aspect-square rounded-none!" />)}</div>
        ) : posts.length === 0 ? (
          <StateView icon={SquarePen} title="No posts yet">{empty}</StateView>
        ) : tab === 'list' ? (
          posts.map((post) => <PostCard key={post.id} post={post} onGone={remove} wide />)
        ) : (
          <ul className="-mx-4 mt-1 grid grid-cols-3 gap-0.5 md:mx-0 md:gap-1">
            {posts.map((post) => (
              <li key={post.id}>
                <button type="button" aria-label={post.text ? `Open post: ${post.text.slice(0, 60)}` : 'Open photo'} onClick={() => setOpen(post)} className="relative block aspect-square w-full overflow-clip -outline-offset-2">
                  {post.media.length > 0 ? (
                    <>
                      <Still post={post} name="thumb" />
                      {(post.media.length > 1 || post.media[0]?.kind !== 'photo') && (
                        <span className="absolute top-2 right-2 text-white [filter:drop-shadow(0_1px_2px_rgba(0,0,0,.7))]">
                          {post.media.length > 1 ? <Images size={18} aria-label="Several" /> : <Play size={18} fill="currentColor" aria-label="Video" />}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="grid size-full place-items-center bg-[linear-gradient(140deg,#1668f0,#062a80)] p-2.5 text-white">
                      <span className="line-clamp-5 text-[0.8125rem] leading-snug font-semibold break-words">{post.text}</span>
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Sheet open={open !== null} onClose={() => setOpen(null)} title="Post">
        {open && <PostCard post={open} onGone={remove} />}
      </Sheet>
    </>
  );
}

function About({ profile }: { profile: Profile }) {
  const style = STYLES.find((s) => s.value === profile.style)?.label;
  const groups: [string, string[]][] = [
    ['Speaks', profile.languages],
    ['Interests', profile.interests],
    ['Personality', profile.personalities],
    ['Here to', profile.purposes],
    ['In conversation', style ? [style] : []],
  ];
  return (
    <div className="space-y-5 py-5">
      {groups.filter(([, items]) => items.length > 0).map(([title, items]) => (
        <div key={title}>
          <h3 className="mb-2 text-[0.875rem] font-medium text-ink-2">{title}</h3>
          <div className="flex flex-wrap gap-2">{items.map((item) => <Chip key={item}>{item}</Chip>)}</div>
        </div>
      ))}
    </div>
  );
}
