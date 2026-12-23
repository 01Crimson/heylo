import { Flag, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Avatar } from '@/components/profile/Avatar';
import { ReportSheet } from '@/components/safety/ReportSheet';
import { FullScreen, IconButton, Spinner } from '@/components/ui';
import { useProfile } from '@/hooks/useProfile';
import { errorMessage } from '@/services/errors';
import { deleteStory, markSeen, openSnap, storyPicture, storyVideo, type StoryGroup } from '@/services/stories';
import { useSession } from '@/stores/session';
import type { Snap, Story } from '@/types/post';
import { timeAgo } from '@/utils/dates';

const PHOTO_MS = 6000;

/** Plays the stories of one person after another. Tap the sides to skip, hold to pause. */
export function StoryViewer({ groups, start, onClose, onDeleted }: { groups: StoryGroup[]; start: number; onClose: () => void; onDeleted: (story: Story) => void }) {
  const me = useSession((s) => s.uid);
  const [at, setAt] = useState({ group: start, story: 0 });
  const [source, setSource] = useState<{ id: string; url: string } | null>(null);
  const [share, setShare] = useState(0);
  const [held, setHeld] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [problem, setProblem] = useState('');
  const player = useRef<HTMLVideoElement>(null);
  const elapsed = useRef(0);
  const group = groups[at.group];
  const story = group?.stories[at.story];
  const profile = useProfile(group?.author ?? me);
  const name = profile?.displayName ?? '';
  const paused = held || reporting;
  const ready = source?.id === story?.id;

  const go = useCallback(
    (step: 1 | -1) => {
      elapsed.current = 0;
      setShare(0);
      setProblem('');
      const count = group?.stories.length ?? 0;
      if (step === 1 && at.story + 1 < count) setAt({ ...at, story: at.story + 1 });
      else if (step === 1) {
        if (at.group + 1 < groups.length) setAt({ group: at.group + 1, story: 0 });
        else onClose();
      } else if (at.story > 0) setAt({ ...at, story: at.story - 1 });
      else if (at.group > 0) setAt({ group: at.group - 1, story: 0 });
    },
    [at, group, groups.length, onClose],
  );

  useEffect(() => {
    if (!story) return;
    let current = true;
    let url = '';
    const load = async () => {
      if (story.item.kind === 'photo') return storyPicture(story);
      url = URL.createObjectURL(await storyVideo(story));
      return url;
    };
    load()
      .then((loaded) => {
        if (!current) return;
        setSource({ id: story.id, url: loaded });
        markSeen(story);
      })
      .catch(() => current && setProblem('This story couldn’t be loaded.'));
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [story]);

  // The bar at the top: photos last a few seconds, videos as long as they are.
  const isPhoto = story?.item.kind === 'photo';
  useEffect(() => {
    if (!ready || paused || !isPhoto) return;
    const timer = setInterval(() => {
      elapsed.current += 100;
      setShare(elapsed.current / PHOTO_MS);
      if (elapsed.current >= PHOTO_MS) go(1);
    }, 100);
    return () => clearInterval(timer);
  }, [ready, paused, isPhoto, go]);
  useEffect(() => {
    if (paused) player.current?.pause();
    else void player.current?.play().catch(() => {});
  }, [paused, ready]);

  if (!group || !story) return null;
  return (
    <FullScreen label={`Story by ${name}`} onClose={onClose}>
      <div
        className="mx-auto flex h-full max-w-xl flex-col pt-[calc(var(--safe-t)+0.5rem)] pb-[calc(var(--safe-b)+0.5rem)]"
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') go(1);
          if (e.key === 'ArrowLeft') go(-1);
        }}
      >
        <div className="flex gap-1 px-3" aria-hidden="true">
          {group.stories.map((s, i) => (
            <span key={s.id} className="h-[3px] flex-1 overflow-clip rounded-full bg-white/35">
              <span className="block h-full bg-white" style={{ width: `${i < at.story ? 100 : i > at.story ? 0 : Math.min(1, share) * 100}%` }} />
            </span>
          ))}
        </div>
        <header className="flex items-center gap-2.5 px-3 py-2">
          <Avatar photo={profile?.photo ?? ''} name={name} size={34} />
          <p className="min-w-0 flex-1 truncate"><strong>{name}</strong> <span className="text-white/80">{timeAgo(story.at)}</span></p>
          {group.author === me ? (
            <IconButton icon={Trash2} label="Delete this story" className="text-white!" onClick={() => void deleteStory(story).then(() => { onDeleted(story); onClose(); }).catch((e: unknown) => setProblem(errorMessage(e)))} />
          ) : (
            <IconButton icon={Flag} label="Report" className="text-white!" onClick={() => setReporting(true)} />
          )}
          <IconButton icon={X} label="Close story" className="text-white!" onClick={onClose} />
        </header>
        <div className="relative grid min-h-0 flex-1 place-items-center overflow-clip rounded-2xl">
          {problem ? <p role="alert">{problem}</p> : !ready || !source ? <Spinner className="size-8" /> : isPhoto ? (
            <img src={source.url} alt={story.text || `Story by ${name}`} draggable={false} className="absolute inset-0 size-full object-contain" />
          ) : (
            <video
              ref={player}
              src={source.url}
              autoPlay
              playsInline
              aria-label={`Video by ${name}`}
              onTimeUpdate={({ currentTarget: v }) => Number.isFinite(v.duration) && setShare(v.currentTime / v.duration)}
              onEnded={() => go(1)}
              onError={() => setProblem('This video can’t be played here.')}
              className="absolute inset-0 size-full object-contain"
            />
          )}
          {story.text && <p className="absolute inset-x-4 bottom-5 rounded-2xl bg-black/65 px-4 py-2.5 text-center break-words">{story.text}</p>}
          {([-1, 1] as const).map((step) => (
            <button
              key={step}
              type="button"
              aria-label={step === 1 ? 'Next story' : 'Previous story'}
              onPointerDown={() => setHeld(true)}
              onPointerUp={() => setHeld(false)}
              onPointerCancel={() => setHeld(false)}
              onPointerLeave={() => setHeld(false)}
              onClick={() => go(step)}
              className={`absolute inset-y-0 -outline-offset-4 ${step === 1 ? 'right-0 w-2/3' : 'left-0 w-1/3'}`}
            />
          ))}
        </div>
      </div>
      <ReportSheet
        open={reporting}
        onClose={() => setReporting(false)}
        uid={group.author}
        name={name}
        callId=""
        messages={[`Story from ${new Date(story.at).toLocaleString()}: ${story.text || '(no caption)'}`]}
        onDone={onClose}
      />
    </FullScreen>
  );
}

/** Opens a snap. By the time it is on screen, it no longer exists in the database. */
export function SnapViewer({ snap, onClose }: { snap: Snap; onClose: () => void }) {
  const me = useSession((s) => s.uid);
  const profile = useProfile(snap.from);
  const [photo, setPhoto] = useState('');
  const [problem, setProblem] = useState('');
  const [reporting, setReporting] = useState(false);
  const asked = useRef(false);
  const name = profile?.displayName ?? '';
  useEffect(() => {
    // It can only be fetched once, even if React runs this twice.
    if (asked.current) return;
    asked.current = true;
    openSnap(me, snap).then(setPhoto).catch((e: unknown) => setProblem(errorMessage(e)));
  }, [me, snap]);
  return (
    <FullScreen label={`Snap from ${name}`} onClose={onClose}>
      <div className="mx-auto flex h-full max-w-xl flex-col pt-[calc(var(--safe-t)+0.5rem)] pb-[calc(var(--safe-b)+1rem)]">
        <header className="flex items-center gap-2.5 px-3 py-2">
          <Avatar photo={profile?.photo ?? ''} name={name} size={34} />
          <p className="min-w-0 flex-1 truncate"><strong>{name}</strong> <span className="text-white/80">{timeAgo(snap.at)}</span></p>
          <IconButton icon={Flag} label="Report" className="text-white!" onClick={() => setReporting(true)} />
          <IconButton icon={X} label="Close snap" className="text-white!" onClick={onClose} />
        </header>
        <div className="relative grid min-h-0 flex-1 place-items-center">
          {problem ? <p role="alert">{problem}</p> : photo ? <img src={photo} alt={snap.text || `Snap from ${name}`} className="absolute inset-0 size-full object-contain" /> : <Spinner className="size-8" />}
          {photo && snap.text && <p className="absolute inset-x-4 bottom-5 rounded-2xl bg-black/65 px-4 py-2.5 text-center break-words">{snap.text}</p>}
        </div>
        <p className="text-note pt-3 text-center text-white/80">You can only see this once.</p>
      </div>
      <ReportSheet open={reporting} onClose={() => setReporting(false)} uid={snap.from} name={name} callId="" messages={[`Snap from ${new Date(snap.at).toLocaleString()}: ${snap.text || '(no caption)'}`]} onDone={onClose} />
    </FullScreen>
  );
}
