import { Bell, Camera, CameraOff, Mic, MicOff, SlidersHorizontal, SwitchCamera, Video as VideoIcon, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { BrandLogo } from '@/components/brand/BrandMark';
import { Video } from '@/components/call/Video';
import { Avatar } from '@/components/profile/Avatar';
import { Button, Chip, Spinner } from '@/components/ui';
import { describe } from '@/matching/describe';
import { loadPreferences } from '@/services/matching';
import { countOnline } from '@/services/presence';
import { useCall } from '@/stores/call';
import { useDeviceSettings } from '@/stores/deviceSettings';
import { useMedia, type MediaProblem } from '@/stores/media';
import { useSession } from '@/stores/session';
import { isUnread, requestsFor, useSocial } from '@/stores/social';
import type { Preferences } from '@/types/social';

const problems: Record<Exclude<MediaProblem, ''>, string> = {
  denied: 'Heylo isn’t allowed to use your camera or microphone. Allow both in your browser’s site settings, then try again.',
  missing: 'We couldn’t find a camera and microphone on this device.',
  busy: 'Your camera or microphone is being used by another app.',
  unsupported: 'This browser can’t make video calls.',
};

export default function HomePage() {
  const navigate = useNavigate();
  const { uid, profile } = useSession();
  const media = useMedia();
  const mirror = useDeviceSettings((s) => s.mirror);
  const startSearch = useCall((s) => s.startSearch);
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [online, setOnline] = useState<number | null>(null);
  const alerts = useSocial(
    (s) => requestsFor(s.friendships, uid).length + s.conversations.filter((c) => isUnread(c, uid)).length,
  );

  useEffect(() => {
    let current = true;
    void loadPreferences(uid).then((p) => current && setPrefs(p)).catch(() => {});
    const count = () => {
      if (document.visibilityState !== 'visible') return;
      void countOnline().then((n) => current && setOnline(n)).catch(() => {});
    };
    const first = setTimeout(count, 1500); // after this device has checked in
    const timer = setInterval(count, 60_000);
    return () => {
      current = false;
      clearTimeout(first);
      clearInterval(timer);
      // The camera never stays on behind another page.
      if (useCall.getState().phase === 'idle') useMedia.getState().stop();
    };
  }, [uid]);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4 md:max-w-3xl">
      <header className="flex items-center gap-3">
        <span className="flex-1">
          <BrandLogo />
          <span className="block min-h-5 text-[0.8125rem] text-ink-2" aria-live="polite">
            {online !== null && `${Math.max(1, online).toLocaleString()} online now`}
          </span>
        </span>
        <Link
          to="/notifications"
          aria-label={alerts > 0 ? `Notifications, ${alerts} new` : 'Notifications'}
          className="glass relative grid size-11 place-items-center rounded-full"
        >
          <Bell size={20} aria-hidden="true" />
          {alerts > 0 && (
            <span className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-[#be123c] px-1 text-[0.6875rem] font-bold text-white">
              {alerts}
            </span>
          )}
        </Link>
        <Link to="/profile" aria-label="Your profile" className="rounded-full">
          <Avatar photo={profile?.photo ?? ''} name={profile?.displayName ?? ''} size={44} />
        </Link>
      </header>

      <section
        aria-label="Camera preview"
        className="glass relative h-[clamp(15rem,46dvh,30rem)] overflow-clip rounded-[2rem]"
      >
        {media.stream && media.camera ? (
          <Video stream={media.stream} muted mirrored={mirror && media.facing === 'user'} label="Your camera" className="absolute inset-0" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-4 px-6 pb-14 text-center">
            {media.starting ? (
              <Spinner className="size-8" />
            ) : media.problem ? (
              <>
                <CameraOff size={30} aria-hidden="true" />
                <p role="alert" className="max-w-sm text-ink-2">{problems[media.problem]}</p>
                <Button onClick={() => void media.start()}>Try again</Button>
              </>
            ) : media.stream ? (
              <p className="text-ink-2">Your camera is off.</p>
            ) : (
              <>
                <p className="max-w-xs text-ink-2">
                  Your camera and microphone are off. Check how you look before you meet someone.
                </p>
                <Button icon={Camera} onClick={() => void media.start()}>
                  Turn on camera
                </Button>
              </>
            )}
          </div>
        )}
        {media.stream && (
          <div className="absolute inset-x-0 bottom-4 flex justify-center gap-3">
            <Toggle on={media.microphone} icons={[Mic, MicOff]} labels={['Mute microphone', 'Unmute microphone']} onClick={() => media.setMicrophone(!media.microphone)} />
            <Toggle on={media.camera} icons={[VideoIcon, CameraOff]} labels={['Turn camera off', 'Turn camera on']} onClick={() => void media.setCamera(!media.camera)} />
            <Toggle on icons={[SwitchCamera, SwitchCamera]} labels={['Flip camera', 'Flip camera']} onClick={() => void media.flip()} />
          </div>
        )}
      </section>

      <Button variant="primary" size="lg" block className="glow min-h-16 text-[1.1875rem]" onClick={() => void startSearch()}>
        Start Matching
      </Button>

      <section aria-label="Match preferences" className="flex items-center gap-2">
        <div className="flex min-h-11 flex-1 flex-wrap items-center gap-2">
          {prefs && describe(prefs).slice(0, 6).map((item) => <Chip key={item}>{item}</Chip>)}
          {prefs && describe(prefs).length > 6 && <Chip>+{describe(prefs).length - 6}</Chip>}
        </div>
        <Button icon={SlidersHorizontal} aria-label="Edit preferences" onClick={() => void navigate('/preferences')}>
          Edit
        </Button>
      </section>
    </div>
  );
}

function Toggle({ on, icons, labels, onClick }: { on: boolean; icons: [LucideIcon, LucideIcon]; labels: [string, string]; onClick: () => void }) {
  const Icon = icons[on ? 0 : 1];
  const label = labels[on ? 0 : 1];
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid size-12 place-items-center rounded-full ${on ? 'bg-black/55 text-white' : 'bg-white text-[#12152A]'}`}
    >
      <Icon size={20} aria-hidden="true" />
    </button>
  );
}
