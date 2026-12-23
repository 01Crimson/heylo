import { CameraOff, Eye, Mic, MicOff, SwitchCamera, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Video } from '@/components/call/Video';
import { FormError } from '@/components/forms';
import { LiveOverlay, useLiveChat } from '@/components/live/LiveOverlay';
import { PersonRow } from '@/components/profile/PersonRow';
import { Button, FullScreen, IconButton, ListGroup, Sheet, Spinner } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { useKeepAwake } from '@/hooks/useKeepAwake';
import { MAX_VIEWERS, startLive, type LiveHost } from '@/services/live';
import { useMedia } from '@/stores/media';
import { useSession } from '@/stores/session';
import { useSocial } from '@/stores/social';

export default function HostPage() {
  const navigate = useNavigate();
  const { uid: me, profile } = useSession();
  const friendships = useSocial((s) => s.friendships);
  const media = useMedia();
  const [title, setTitle] = useState('');
  const [host, setHost] = useState<LiveHost | null>(null);
  const [viewers, setViewers] = useState<string[]>([]);
  const [sheet, setSheet] = useState<'viewers' | 'end' | null>(null);
  const chat = useLiveChat();
  const { pending, error, run } = useAction();
  const running = useRef<LiveHost | null>(null);
  const shown = useRef(true);
  useKeepAwake(host !== null);

  const { start, stop, stream } = media;
  useEffect(() => {
    shown.current = true;
    // The camera may open only after the page was left.
    void start().then(() => { if (!shown.current) stop(); });
    return () => {
      shown.current = false;
      // Leaving the page, in any way, ends the live video and turns the camera off.
      void running.current?.stop().catch(() => {});
      running.current = null;
      stop();
    };
  }, [start, stop]);
  useEffect(() => {
    if (stream) host?.replace(stream);
  }, [host, stream]);

  const begin = () =>
    void run(async () => {
      const now = await start();
      if (!now) return;
      const friends = friendships.filter((f) => f.state === 'accepted').map((f) => f.other);
      const started = await startLive(me, profile?.displayName ?? '', title, friends, now, {
        onViewers: setViewers, onLine: chat.onLine, onHeart: chat.onHeart,
      });
      if (!shown.current) return void started.stop();
      running.current = started;
      setHost(started);
    });
  const leave = () => void navigate('/feed');

  return (
    <FullScreen label={host ? 'You are live' : 'Go live'} onClose={() => (host ? setSheet('end') : leave())}>
      <div className="absolute inset-0 grid place-items-center">
        {stream && media.camera ? (
          <Video stream={stream} muted mirrored={media.facing === 'user'} label="Your live video" />
        ) : media.problem ? (
          <div role="alert" className="flex max-w-xs flex-col items-center gap-3 text-center">
            <CameraOff size={28} aria-hidden="true" /> Heylo needs your camera and microphone to go live.
            <Button className="text-white!" onClick={() => void start()}>Try again</Button>
          </div>
        ) : (
          <Spinner className="size-8" />
        )}
      </div>
      <header className="absolute inset-x-0 top-0 flex items-center gap-2 bg-gradient-to-b from-black/60 to-transparent px-4 pt-[calc(var(--safe-t)+0.75rem)] pb-8">
        <IconButton icon={X} label={host ? 'End live' : 'Close'} className="text-white!" onClick={() => (host ? setSheet('end') : leave())} />
        <span className="flex-1">{host && <span className="rounded-md bg-[#be123c] px-2.5 py-1 font-bold">LIVE</span>}</span>
        {host && (
          <button type="button" aria-label={`${viewers.length} watching. See who`} onClick={() => setSheet('viewers')} className="flex min-h-11 items-center gap-1.5 rounded-full bg-black/50 px-4 font-semibold tabular-nums">
            <Eye size={18} aria-hidden="true" /> {viewers.length}
          </button>
        )}
        <IconButton icon={media.microphone ? Mic : MicOff} label={media.microphone ? 'Mute microphone' : 'Unmute microphone'} className="text-white!" onClick={() => media.setMicrophone(!media.microphone)} />
        <IconButton icon={SwitchCamera} label="Flip camera" className="text-white!" onClick={() => void media.flip()} />
      </header>

      {host ? (
        <LiveOverlay chat={chat} onSay={host.say} />
      ) : (
        <div className="absolute inset-x-0 bottom-0 space-y-3 bg-gradient-to-t from-black/85 to-transparent px-5 pt-16 pb-[calc(var(--safe-b)+1.25rem)]">
          <input aria-label="Title" placeholder="What’s it about? (optional)" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} className="min-h-12 w-full rounded-full bg-white/20 px-4 text-white placeholder:text-white/80" />
          <p className="text-note text-white/85">Only your friends can watch, up to {MAX_VIEWERS} at a time. Heylo doesn’t record or save it.</p>
          <FormError>{error}</FormError>
          <Button variant="primary" size="lg" block loading={pending} disabled={!stream} onClick={begin}>Go live</Button>
        </div>
      )}

      <Sheet open={sheet === 'viewers'} onClose={() => setSheet(null)} title="Watching now">
        {viewers.length === 0 ? <p className="text-ink-2">No one yet. Your friends have been told.</p> : (
          <ListGroup>
            {viewers.map((uid) => (
              <PersonRow key={uid} uid={uid}><Button variant="danger" onClick={() => host?.remove(uid)}>Remove</Button></PersonRow>
            ))}
          </ListGroup>
        )}
      </Sheet>
      <Sheet open={sheet === 'end'} onClose={() => setSheet(null)} title="End your live video?">
        <p className="mb-5 text-ink-2">Everyone watching will leave. It isn’t saved.</p>
        <Button size="lg" block variant="danger" onClick={leave}>End live</Button>
      </Sheet>
    </FullScreen>
  );
}
