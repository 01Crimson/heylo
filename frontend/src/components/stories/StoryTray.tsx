import { Aperture, Camera, Images, Plus, Radio } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { FormError } from '@/components/forms';
import { Avatar } from '@/components/profile/Avatar';
import { Button, Sheet, Spinner } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { useProfile } from '@/hooks/useProfile';
import { loadStories, seenStories, type StoryGroup } from '@/services/stories';
import { useSession } from '@/stores/session';
import { useSocial } from '@/stores/social';
import { MAX_VIDEO_SECONDS, type PreparedMedia, type Snap } from '@/types/post';
import { preparePostPhoto } from '@/utils/image';
import { prepareVideo } from '@/utils/video';
import { SnapCamera, StoryPreview, type CameraGoal } from './Camera';
import { SnapViewer, StoryViewer } from './StoryViewer';

const RING = 'bg-[conic-gradient(from_210deg,#0a4bd0,#2f7dff,#7ddcff,#2f7dff,#0a4bd0)]';

/** Snaps, live videos and stories, in a row above the feed. */
export function StoryTray({ round }: { round: number }) {
  const navigate = useNavigate();
  const me = useSession((s) => s.uid);
  const profile = useSession((s) => s.profile);
  const { friendships, snaps, ready } = useSocial();
  const friends = friendships.filter((f) => f.state === 'accepted').map((f) => f.other).join();
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [again, setAgain] = useState(0);
  const [viewing, setViewing] = useState<{ groups: StoryGroup[]; start: number } | null>(null);
  const [snap, setSnap] = useState<Snap | null>(null);
  const [camera, setCamera] = useState<CameraGoal | null>(null);
  const [adding, setAdding] = useState(false);
  const [media, setMedia] = useState<PreparedMedia | null>(null);
  const [progress, setProgress] = useState('');
  const [notice, setNotice] = useState<{ text: string; undo?: () => Promise<void> } | null>(null);
  const picking = useAction();
  const undoing = useAction();

  useEffect(() => {
    if (!ready) return;
    let current = true;
    const load = () =>
      document.visibilityState === 'visible' &&
      void loadStories(me, friends ? friends.split(',') : []).then((list) => current && setGroups(list)).catch(() => {});
    load();
    // Someone going live should show up without pulling to refresh.
    const timer = setInterval(load, 120_000);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [me, friends, ready, round, again]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 8000);
    return () => clearTimeout(timer);
  }, [notice]);

  const seen = seenStories();
  const fresh = (g: StoryGroup) => g.stories.some((s) => !seen.has(s.id));
  const mine = groups.find((g) => g.author === me);
  const others = groups.filter((g) => g.author !== me);
  const live = others.filter((g) => g.live);
  const stories = others.filter((g) => g.stories.length > 0).sort((a, b) => Number(fresh(b)) - Number(fresh(a)));

  const done = (text: string, undo?: () => Promise<void>) => {
    setCamera(null);
    setMedia(null);
    setNotice({ text, ...(undo ? { undo } : {}) });
    setAgain((n) => n + 1);
  };
  const pick = (file: File) =>
    void picking.run(async () => {
      try {
        setProgress('Preparing…');
        const prepared = file.type.startsWith('video/')
          ? await prepareVideo(file, (share) => setProgress(`Preparing video… ${Math.round(share * 100)}%`))
          : await preparePostPhoto(file);
        setAdding(false);
        setMedia(prepared);
      } finally {
        setProgress('');
      }
    });

  return (
    <section aria-label="Stories" className="-mx-4 md:mx-0">
      <ul className="flex gap-3 overflow-x-auto px-4 py-1 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Bubble label="Your story" ring={Boolean(mine?.stories.length)} onClick={() => (mine?.stories.length ? setViewing({ groups: [mine], start: 0 }) : setAdding(true))}
          extra={
            <button type="button" aria-label="Add to your story" onClick={() => setAdding(true)} className="cta absolute -right-1.5 bottom-4 grid size-7 place-items-center rounded-full border-2 border-bg before:absolute before:-inset-2">
              <Plus size={15} strokeWidth={3} aria-hidden="true" />
            </button>
          }
        >
          <Avatar photo={profile?.photo ?? ''} name={profile?.displayName ?? ''} size={58} />
        </Bubble>
        <Bubble label="Quick snap" onClick={() => setCamera('snap')}><Tile icon={<Aperture size={25} aria-hidden="true" />} /></Bubble>
        <Bubble label="Go live" onClick={() => void navigate('/live')}><Tile icon={<Radio size={25} aria-hidden="true" />} /></Bubble>
        {snaps.map((s) => <PersonBubble key={s.id} uid={s.from} ring tag="Snap" onClick={() => setSnap(s)} />)}
        {live.map((g) => <PersonBubble key={`live-${g.author}`} uid={g.author} ring tag="Live" onClick={() => void navigate(`/live/${g.author}`)} />)}
        {stories.map((g, i) => <PersonBubble key={g.author} uid={g.author} ring={fresh(g)} onClick={() => setViewing({ groups: stories, start: i })} />)}
      </ul>
      {notice && (
        <p role="status" className="mx-4 mt-2 flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-fill px-4">
          {notice.text}
          {notice.undo && (
            <Button variant="plain" loading={undoing.pending} onClick={() => void undoing.run(async () => { await notice.undo?.(); setNotice({ text: 'Snap taken back.' }); })}>Undo</Button>
          )}
        </p>
      )}
      <div className="px-4"><FormError>{undoing.error}</FormError></div>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Add to your story">
        <div className="flex flex-col gap-3">
          {progress ? (
            <p role="status" className="flex min-h-12 items-center justify-center gap-3 tabular-nums"><Spinner /> {progress}</p>
          ) : (
            <>
              <Button size="lg" icon={Camera} onClick={() => { setAdding(false); setCamera('story'); }}>Take a photo</Button>
              <label className="glass flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-full font-semibold has-focus-visible:outline-2 has-focus-visible:outline-[var(--focus)]">
                <Images size={19} aria-hidden="true" /> Choose a photo or video
                <input type="file" accept="image/*,video/*" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) pick(file); }} />
              </label>
            </>
          )}
          <FormError>{picking.error}</FormError>
          <p className="text-note text-ink-3">Your friends can see it for 24 hours. Videos are cut to the first {MAX_VIDEO_SECONDS} seconds.</p>
        </div>
      </Sheet>
      {camera && <SnapCamera goal={camera} onClose={() => setCamera(null)} onDone={done} />}
      {media && <StoryPreview media={media} onClose={() => setMedia(null)} onDone={done} />}
      {snap && <SnapViewer snap={snap} onClose={() => setSnap(null)} />}
      {viewing && <StoryViewer {...viewing} onClose={() => { setViewing(null); setGroups([...groups]); }} onDeleted={() => setAgain((n) => n + 1)} />}
    </section>
  );
}

function Tile({ icon }: { icon: ReactNode }) {
  return <span className="grid size-[58px] place-items-center rounded-full bg-fill text-link">{icon}</span>;
}

function Bubble({ label, ring, tag, onClick, children, extra }: { label: string; ring?: boolean; tag?: string; onClick: () => void; children: ReactNode; extra?: ReactNode }) {
  return (
    <li className="relative shrink-0">
      <button type="button" aria-label={tag ? `${tag}: ${label}` : label} onClick={onClick} className="flex w-[70px] flex-col items-center gap-1 rounded-2xl">
        <span className={`relative rounded-full p-[2.5px] ${tag === 'Live' ? 'bg-[#e11d48]' : ring ? RING : 'bg-line'}`}>
          <span className="block rounded-full bg-bg p-[2.5px]">{children}</span>
          {tag && <span className={`absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-md border-2 border-bg px-1.5 text-[0.6875rem] leading-4 font-bold text-white ${tag === 'Live' ? 'bg-[#be123c]' : 'bg-[#0a4bd0]'}`}>{tag}</span>}
        </span>
        <span className="w-full truncate text-center text-[0.75rem] text-ink-2">{label}</span>
      </button>
      {extra}
    </li>
  );
}

function PersonBubble({ uid, ...rest }: { uid: string; ring: boolean; tag?: string; onClick: () => void }) {
  const profile = useProfile(uid);
  const name = profile?.displayName ?? '…';
  return <Bubble label={name.split(' ')[0] ?? name} {...rest}><Avatar photo={profile?.photo ?? ''} name={name} size={58} /></Bubble>;
}
