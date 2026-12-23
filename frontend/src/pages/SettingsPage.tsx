import {
  Bell,
  CircleHelp,
  Component,
  FileText,
  Gavel,
  HeartHandshake,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserRound,
  Video,
  Wind,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  ActionRow,
  Button,
  LinkRow,
  ListGroup,
  SegmentedControl,
  Sheet,
  SwitchRow,
  ValueRow,
} from '@/components/ui';
import { PageHeader } from '@/layouts/PageHeader';
import { myRole } from '@/services/admin';
import { useAppearance } from '@/stores/appearance';
import { useOnboarding } from '@/stores/onboarding';
import { useSession } from '@/stores/session';
import type { ThemeChoice } from '@/types/appearance';

const themes: { value: ThemeChoice; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

export default function SettingsPage() {
  const navigate = useNavigate();
  const { theme, reduceTransparency, reduceMotion, update } = useAppearance();
  const setCompleted = useOnboarding((s) => s.setCompleted);
  const uid = useSession((s) => s.uid);
  const [staff, setStaff] = useState(false);
  useEffect(() => void myRole(uid).then((role) => setStaff(role !== null)).catch(() => {}), [uid]);
  const [replayOpen, setReplayOpen] = useState(false);

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Settings" back="/home" />
      <div className="space-y-8">
        <ListGroup title="Account">
          <LinkRow to="/profile/edit" icon={UserRound} label="Edit profile" />
          <LinkRow
            to="/settings/account"
            icon={KeyRound}
            label="Login and security"
            detail="Email, password, devices, delete account"
          />
          <LinkRow to="/settings/privacy" icon={Lock} label="Privacy" detail="Online status, requests, blocked people" />
          {staff && <LinkRow to="/moderation" icon={Gavel} label="Moderation" />}
        </ListGroup>

        <ListGroup title="App">
          <LinkRow to="/settings/calls" icon={Video} label="Calls" detail="Camera, microphone, quality" />
          <LinkRow to="/settings/notifications" icon={Bell} label="Notifications" />
        </ListGroup>

        <ListGroup
          title="Appearance"
          note="These are saved on this device. Heylo also follows your device’s own accessibility settings."
        >
          <div className="p-3">
            <SegmentedControl
              label="Theme"
              value={theme}
              options={themes}
              onChange={(value) => update({ theme: value })}
            />
          </div>
          <SwitchRow
            icon={Sparkles}
            label="Reduce transparency"
            detail="Solid surfaces instead of glass"
            checked={reduceTransparency}
            onChange={(value) => update({ reduceTransparency: value })}
          />
          <SwitchRow
            icon={Wind}
            label="Reduce motion"
            detail="Fewer movements and transitions"
            checked={reduceMotion}
            onChange={(value) => update({ reduceMotion: value })}
          />
        </ListGroup>

        <ListGroup title="About Heylo">
          <LinkRow to="/settings/help" icon={CircleHelp} label="Help" />
          <ActionRow
            icon={RotateCcw}
            label="Replay the introduction"
            onPress={() => setReplayOpen(true)}
          />
          {import.meta.env.DEV && (
            <LinkRow
              to="/design"
              icon={Component}
              label="Design system"
              detail="Development builds only"
            />
          )}
          <LinkRow to="/guidelines" icon={HeartHandshake} label="Community guidelines" />
          <LinkRow to="/terms" icon={FileText} label="Terms of service" />
          <LinkRow to="/privacy" icon={ShieldCheck} label="Privacy policy" />
          <ValueRow label="Version" value={`0.12 (${new Date(__VERSION__ * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${__VERSION__ % 100_000})`} />
        </ListGroup>
      </div>

      <Sheet open={replayOpen} onClose={() => setReplayOpen(false)} title="Replay the introduction?">
        <p className="text-body mb-6 text-ink-2">
          You’ll see the three welcome screens again. Your settings stay as they are.
        </p>
        <div className="flex flex-col gap-3">
          <Button
            variant="primary"
            size="lg"
            onClick={() => {
              setCompleted(false);
              void navigate('/welcome');
            }}
          >
            Replay
          </Button>
          <Button size="lg" onClick={() => setReplayOpen(false)}>
            Not now
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
