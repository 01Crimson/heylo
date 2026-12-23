import { Eye, Flag, Radio, Volume2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { LiveOverlay, useLiveChat } from '@/components/live/LiveOverlay';
import { Video } from '@/components/call/Video';
import { Avatar } from '@/components/profile/Avatar';
import { ReportSheet } from '@/components/safety/ReportSheet';
import { Button, FullScreen, IconButton, Spinner } from '@/components/ui';
import { useKeepAwake } from '@/hooks/useKeepAwake';
import { useProfile } from '@/hooks/useProfile';
import { errorMessage } from '@/services/errors';
import { watchLive, type LiveViewer } from '@/services/live';
import { useSession } from '@/stores/session';

export default function WatchPage() {
  const { uid: host = '' } = useParams();
  const navigate = useNavigate();
  const me = useSession((s) => s.uid);
  const profile = useProfile(host);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [state, setState] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');
  const [ended, setEnded] = useState('');
  const [count, setCount] = useState(0);
  const [silent, setSilent] = useState(false);
  const [reporting, setReporting] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const viewer = useRef<LiveViewer | null>(null);
  const chat = useLiveChat();
  const { onLine, onHeart } = chat;
  const name = profile?.displayName ?? '';
  useKeepAwake(ended === '');

  useEffect(() => {
    let current = true;
    // A moment's wait, so opening and closing at once doesn't join twice.
    const timer = setTimeout(() => {
      watchLive(me, host, {
        onStream: (s) => current && setStream(s),
        onLine, onHeart,
        onViewers: setCount,
        onState: (s) => current && setState(s),
        onEnd: (reason) => current && setEnded(reason),
      })
        .then((v) => {
          if (current) viewer.current = v;
          else v.stop();
        })
        .catch((e: unknown) => current && setEnded(errorMessage(e)));
    }, 50);
    return () => {
      current = false;
      clearTimeout(timer);
      viewer.current?.stop();
      viewer.current = null;
    };
  }, [me, host, onLine, onHeart]);

  // Browsers may refuse to start with sound when the page was opened from a notification.
  useEffect(() => {
    if (state !== 'connected') return;
    const timer = setTimeout(() => setSilent(box.current?.querySelector('video')?.paused === true), 1500);
    return () => clearTimeout(timer);
  }, [state]);
  const leave = () => void navigate('/feed');

  return (
    <FullScreen label={`Live video by ${name}`} onClose={leave}>
      <div ref={box} className="absolute inset-0 grid place-items-center">
        {ended ? (
          <div className="flex max-w-xs flex-col items-center gap-4 text-center" role="status">
            <Radio size={30} aria-hidden="true" />
            <p className="text-headline">{ended}</p>
            <Button variant="primary" onClick={leave}>Back to the feed</Button>
          </div>
        ) : (
          <>
            {stream && <Video stream={stream} fit="contain" label="Live video" className="absolute inset-0" />}
            {state !== 'connected' && (
              <p role="status" className="relative flex items-center gap-3 rounded-full bg-black/60 px-5 py-3"><Spinner /> {state === 'connecting' ? 'Joining…' : 'Reconnecting…'}</p>
            )}
            {silent && (
              <Button variant="primary" icon={Volume2} className="relative" onClick={() => { void box.current?.querySelector('video')?.play(); setSilent(false); }}>Play</Button>
            )}
          </>
        )}
      </div>
      <header className="absolute inset-x-0 top-0 flex items-center gap-2.5 bg-gradient-to-b from-black/60 to-transparent px-4 pt-[calc(var(--safe-t)+0.75rem)] pb-8">
        <Avatar photo={profile?.photo ?? ''} name={name} size={36} />
        <p className="min-w-0 flex-1 truncate font-semibold">{name}</p>
        {!ended && (
          <>
            <span className="rounded-md bg-[#be123c] px-2 py-0.5 font-bold">LIVE</span>
            <span className="flex items-center gap-1 tabular-nums" aria-label={`${count} watching`}><Eye size={17} aria-hidden="true" /> {count}</span>
          </>
        )}
        <IconButton icon={Flag} label="Report" className="text-white!" onClick={() => setReporting(true)} />
        <IconButton icon={X} label="Leave" className="text-white!" onClick={leave} />
      </header>
      {!ended && state === 'connected' && (
        <LiveOverlay chat={chat} onSay={(text) => viewer.current?.say(text)} onHeart={() => { if (viewer.current?.heart()) onHeart(); }} />
      )}
      <ReportSheet open={reporting} onClose={() => setReporting(false)} uid={host} name={name} callId="" messages={['During a live video', ...chat.lines.map((l) => `${l.name}: ${l.text}`)]} onDone={leave} />
    </FullScreen>
  );
}
