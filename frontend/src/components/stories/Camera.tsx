import { CameraOff, SwitchCamera, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Video } from '@/components/call/Video';
import { FormError } from '@/components/forms';
import { FriendPicker } from '@/components/profile/FriendPicker';
import { Button, FullScreen, IconButton, Sheet, Spinner } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { postStory, sendSnap } from '@/services/stories';
import { useSession } from '@/stores/session';
import { useSocial } from '@/stores/social';
import type { PreparedMedia } from '@/types/post';
import { preparePicture } from '@/utils/image';

/** The camera alone, without the microphone. It turns off as soon as this closes. */
function useCamera(active: boolean) {
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!active) return;
    let current = true;
    let opened: MediaStream | undefined;
    const open = async () => {
      setFailed(false);
      opened = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 960 } },
      });
      if (current) setStream(opened);
      else opened.getTracks().forEach((t) => t.stop());
    };
    void open().catch(() => current && setFailed(true));
    return () => {
      current = false;
      opened?.getTracks().forEach((t) => t.stop());
      setStream(null);
    };
  }, [facing, active]);
  return { stream, failed, facing, flip: () => setFacing(facing === 'user' ? 'environment' : 'user') };
}

export type CameraGoal = 'snap' | 'story';

/**
 * A quick snap: a photo taken right now, sent to chosen friends, who can open it once.
 * The same camera can also add to the story.
 */
export function SnapCamera({ goal, onClose, onDone }: { goal: CameraGoal; onClose: () => void; onDone: (notice: string, undo?: () => Promise<void>) => void }) {
  const [photo, setPhoto] = useState<PreparedMedia | null>(null);
  const { stream, failed, facing, flip } = useCamera(photo === null);
  const box = useRef<HTMLDivElement>(null);
  const { error, run } = useAction();

  const capture = () =>
    void run(async () => {
      const video = box.current?.querySelector('video');
      if (!video) return;
      // The camera is on, but its first picture may not be here yet.
      if (!video.videoWidth) await new Promise((done) => video.addEventListener('loadeddata', done, { once: true }));
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      if (facing === 'user') {
        // What you saw is what you send: the front camera is shown as a mirror.
        context?.translate(canvas.width, 0);
        context?.scale(-1, 1);
      }
      context?.drawImage(video, 0, 0);
      setPhoto(preparePicture(canvas));
    });

  return (
    <FullScreen label={goal === 'snap' ? 'Quick snap' : 'Story camera'} onClose={onClose}>
      {photo ? (
        <Send media={photo} goal={goal} onBack={() => setPhoto(null)} onDone={onDone} />
      ) : (
        <div ref={box} className="relative flex h-full flex-col">
          <div className="absolute inset-x-0 top-[calc(var(--safe-t)+0.75rem)] z-10 flex items-center justify-between px-4">
            <IconButton icon={X} label="Close camera" className="text-white!" onClick={onClose} />
            <p className="rounded-full bg-black/50 px-4 py-1.5 font-semibold">{goal === 'snap' ? 'Quick snap' : 'Your story'}</p>
            <IconButton icon={SwitchCamera} label="Flip camera" className="text-white!" onClick={flip} />
          </div>
          <div className="grid min-h-0 flex-1 place-items-center">
            {stream ? (
              <Video stream={stream} muted mirrored={facing === 'user'} fit="contain" label="Camera" />
            ) : failed ? (
              <p role="alert" className="flex max-w-xs flex-col items-center gap-3 text-center"><CameraOff size={28} aria-hidden="true" /> Heylo can’t open your camera. Allow it in your settings, then try again.</p>
            ) : (
              <Spinner className="size-8" />
            )}
          </div>
          <FormError>{error}</FormError>
          <div className="flex justify-center pt-4 pb-[calc(var(--safe-b)+1.75rem)]">
            <button type="button" aria-label="Take photo" disabled={!stream} onClick={capture} className="grid size-20 place-items-center rounded-full border-4 border-white disabled:opacity-40">
              <span className="size-16 rounded-full bg-white transition-transform active:scale-90" />
            </button>
          </div>
        </div>
      )}
    </FullScreen>
  );
}

/** Adds a photo or video from the gallery to the story. */
export function StoryPreview({ media, onClose, onDone }: { media: PreparedMedia; onClose: () => void; onDone: (notice: string) => void }) {
  return (
    <FullScreen label="New story" onClose={onClose}>
      <Send media={media} goal="story" onBack={onClose} onDone={onDone} />
    </FullScreen>
  );
}

function Send({ media, goal, onBack, onDone }: { media: PreparedMedia; goal: CameraGoal; onBack: () => void; onDone: (notice: string, undo?: () => Promise<void>) => void }) {
  const me = useSession((s) => s.uid);
  const friendships = useSocial((s) => s.friendships);
  const friends = friendships.filter((f) => f.state === 'accepted').map((f) => f.other);
  const [text, setText] = useState('');
  const [choosing, setChoosing] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const { pending, error, run } = useAction();

  const toFriends = useCallback(async () => {
    const { count, undo } = await sendSnap(me, chosen, media, text);
    onDone(count === 1 ? 'Snap sent.' : `Snap sent to ${count} friends.`, undo);
  }, [chosen, me, media, onDone, text]);

  return (
    <div className="flex h-full flex-col">
      <div className="relative min-h-0 flex-1">
        <img src={media.still} alt="Your photo" className="size-full object-contain" />
        <IconButton icon={X} label="Back" className="absolute! top-[calc(var(--safe-t)+0.75rem)] left-4 text-white!" onClick={onBack} />
      </div>
      <div className="space-y-3 px-4 pt-3 pb-[calc(var(--safe-b)+1rem)]">
        <input
          aria-label="Caption"
          placeholder="Add a caption"
          maxLength={200}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="min-h-11 w-full rounded-full bg-white/15 px-4 text-white placeholder:text-white/75"
        />
        <FormError>{error}</FormError>
        {goal === 'story' ? (
          <Button variant="primary" size="lg" block loading={pending} onClick={() => void run(async () => { await postStory(me, media, text); onDone('Added to your story.'); })}>
            Share to story
          </Button>
        ) : (
          <Button variant="primary" size="lg" block disabled={friends.length === 0} onClick={() => setChoosing(true)}>
            {friends.length === 0 ? 'Add a friend first' : 'Choose friends'}
          </Button>
        )}
      </div>
      <Sheet open={choosing} onClose={() => setChoosing(false)} title="Send to">
        <FriendPicker friends={friends} chosen={chosen} onChange={setChosen} />
        <p className="text-note my-4 text-ink-3">
          They can open it once. It’s deleted when they do, or after 24 hours. Heylo can’t stop someone from taking a screenshot.
        </p>
        <FormError>{error}</FormError>
        <Button variant="primary" size="lg" block loading={pending} disabled={chosen.length === 0} onClick={() => void run(toFriends)}>
          Send
        </Button>
      </Sheet>
    </div>
  );
}
