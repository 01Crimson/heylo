import { ImagePlus, Play, X } from 'lucide-react';
import { useState } from 'react';
import { FormError } from '@/components/forms';
import { Avatar } from '@/components/profile/Avatar';
import { Button, SegmentedControl, Sheet, Spinner } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { UserError } from '@/services/errors';
import { createPost } from '@/services/posts';
import { useSession } from '@/stores/session';
import {
  MAX_ITEMS, MAX_VIDEO_SECONDS, MAX_VIDEOS, type Audience, type Post, type PreparedMedia,
} from '@/types/post';
import { preparePostPhoto } from '@/utils/image';
import { prepareVideo } from '@/utils/video';

/** The "what's on your mind" line. Opens the full editor. */
export function ComposerBar({ onOpen }: { onOpen: () => void }) {
  const profile = useSession((s) => s.profile);
  return (
    <button type="button" onClick={onOpen} className="glass flex w-full items-center gap-3 rounded-full p-2 pr-4 text-left">
      <Avatar photo={profile?.photo ?? ''} name={profile?.displayName ?? ''} size={40} />
      <span className="flex-1 text-ink-2">What’s on your mind?</span>
      <ImagePlus size={22} className="text-ink-2" aria-hidden="true" />
    </button>
  );
}

export function Composer({ open, onClose, onPosted }: { open: boolean; onClose: () => void; onPosted: (post: Post) => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="New post">
      <Editor onPosted={onPosted} />
    </Sheet>
  );
}

function Editor({ onPosted }: { onPosted: (post: Post) => void }) {
  const me = useSession((s) => s.uid);
  const [text, setText] = useState('');
  const [media, setMedia] = useState<PreparedMedia[]>([]);
  const [progress, setProgress] = useState('');
  // Friends is the safer default: posting to strangers should be a choice.
  const [audience, setAudience] = useState<Audience>('friends');
  const { pending, error, run } = useAction();
  const preparing = progress !== '';

  const add = (files: File[]) =>
    void run(async () => {
      let videos = media.filter((m) => m.video).length;
      let count = media.length;
      try {
        for (const file of files) {
          if (count >= MAX_ITEMS) throw new UserError(`A post can have up to ${MAX_ITEMS} photos and videos.`);
          const isVideo = file.type.startsWith('video/');
          if (isVideo && videos >= MAX_VIDEOS) throw new UserError(`A post can have up to ${MAX_VIDEOS} videos.`);
          setProgress(isVideo ? 'Preparing video…' : 'Preparing photo…');
          const ready = isVideo
            ? await prepareVideo(file, (share) => setProgress(`Preparing video… ${Math.round(share * 100)}%`))
            : await preparePostPhoto(file);
          setMedia((list) => [...list, ready]);
          count += 1;
          if (isVideo) videos += 1;
        }
      } finally {
        setProgress('');
      }
    });

  return (
    <div className="space-y-4">
      <textarea
        aria-label="Your post"
        autoFocus
        rows={3}
        maxLength={1000}
        placeholder="What’s on your mind?"
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="field-sizing-content max-h-48 min-h-24 w-full resize-none rounded-2xl border border-line bg-fill px-4 py-3 text-[1.0625rem] placeholder:text-ink-3"
      />
      {media.length > 0 && (
        <ul className="grid grid-cols-3 gap-2">
          {media.map((m, i) => (
            <li key={m.thumb.slice(-40) + i} className="relative aspect-square overflow-clip rounded-2xl">
              <img src={m.thumb} alt={m.video ? `Video ${i + 1}` : `Photo ${i + 1}`} className="size-full object-cover" />
              {m.video && <Play size={18} fill="currentColor" className="absolute bottom-2 left-2 text-white" aria-hidden="true" />}
              <button
                type="button"
                aria-label={`Remove ${m.video ? 'video' : 'photo'} ${i + 1}`}
                disabled={pending}
                onClick={() => setMedia(media.filter((_, j) => j !== i))}
                className="absolute top-0 right-0 grid size-11 place-items-center"
              >
                <span className="grid size-7 place-items-center rounded-full bg-black/70 text-white"><X size={16} aria-hidden="true" /></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {preparing ? (
        <p role="status" className="flex min-h-12 items-center justify-center gap-3 rounded-2xl bg-fill tabular-nums">
          <Spinner /> {progress}
        </p>
      ) : (
        media.length < MAX_ITEMS && (
          <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-ink-3/60 font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[var(--focus)]">
            <ImagePlus size={20} aria-hidden="true" /> {media.length > 0 ? 'Add more' : 'Add photos or videos'}
            <input
              type="file"
              accept="image/*,video/*"
              multiple
              className="sr-only"
              disabled={pending}
              onChange={(event) => {
                const files = [...(event.target.files ?? [])];
                event.target.value = '';
                if (files.length > 0) add(files);
              }}
            />
          </label>
        )
      )}
      <p className="text-note px-1 text-ink-3">
        Up to {MAX_ITEMS} photos and videos. Videos are cut to the first {MAX_VIDEO_SECONDS} seconds.
      </p>
      <div>
        <SegmentedControl
          label="Who can see this?"
          value={audience}
          options={[{ value: 'friends', label: 'Friends' }, { value: 'everyone', label: 'Everyone' }]}
          onChange={setAudience}
        />
        <p className="text-note mt-2 px-1 text-ink-3">
          {audience === 'friends' ? 'Only your friends can see this.' : 'Anyone on Heylo can see this, including people you’ve never met. Links are removed.'}
        </p>
      </div>
      <FormError>{error}</FormError>
      <Button
        variant="primary"
        size="lg"
        block
        loading={pending && !preparing}
        disabled={preparing || (!text.trim() && media.length === 0)}
        onClick={() => void run(async () => onPosted(await createPost(me, audience, text, media)))}
      >
        Post
      </Button>
    </div>
  );
}
