import { useEffect, useState } from 'react';
import { Button, ListGroup, SwitchRow, ValueRow } from '@/components/ui';
import { PageHeader } from '@/layouts/PageHeader';
import { enablePush, pushPermission, type PushPermission } from '@/services/push';
import { useSession } from '@/stores/session';
import { useDeviceSettings } from '@/stores/deviceSettings';

export default function NotificationSettingsPage() {
  const s = useDeviceSettings();
  const supported = typeof Notification !== 'undefined';
  const [permission, setPermission] = useState(supported ? Notification.permission : 'denied');
  const me = useSession((s) => s.uid);
  const [phone, setPhone] = useState<PushPermission>('unsupported');
  useEffect(() => void pushPermission().then(setPhone).catch(() => {}), []);
  const native = phone !== 'unsupported';
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Notifications" back="/settings" />
      <div className="space-y-8">
        <ListGroup title="While Heylo is open"
          note={native ? 'When Heylo is closed, your phone’s own settings decide.' : 'Notifications arrive while Heylo is open in a tab, even if you’re looking at another one. The Android app can also get them while it’s closed.'}>
          <SwitchRow label="Incoming calls" checked={s.notifyCalls} onChange={(notifyCalls) => s.update({ notifyCalls })} />
          <SwitchRow label="Messages" checked={s.notifyMessages} onChange={(notifyMessages) => s.update({ notifyMessages })} />
          <SwitchRow label="Activity" detail="Reactions, comments, snaps and live videos" checked={s.notifyActivity} onChange={(notifyActivity) => s.update({ notifyActivity })} />
          <SwitchRow label="Friend requests" checked={s.notifyRequests} onChange={(notifyRequests) => s.update({ notifyRequests })} />
        </ListGroup>
        <ListGroup>
          <SwitchRow label="Sounds" checked={s.sounds} onChange={(sounds) => s.update({ sounds })} />
          <SwitchRow label="Vibration" checked={s.vibration} onChange={(vibration) => s.update({ vibration })} />
        </ListGroup>
        {native && (
          <ListGroup title="On this phone">
            <ValueRow label="Notifications" value={phone === 'granted' ? 'On' : 'Off'} />
          </ListGroup>
        )}
        {phone === 'prompt' && <Button size="lg" block onClick={() => void enablePush(me, true).then(setPhone)}>Turn on phone notifications</Button>}
        {phone === 'denied' && <p className="px-4 text-ink-2">Your phone is blocking them. Open your phone’s settings, then Apps, Heylo, Notifications.</p>}
        {!native && supported && permission === 'default' && (
          <Button size="lg" block onClick={() => void Notification.requestPermission().then(setPermission)}>
            Allow browser notifications
          </Button>
        )}
        {!native && supported && permission === 'denied' && (
          <p className="px-4 text-ink-2">Your browser is blocking notifications. You can allow them in its site settings.</p>
        )}
      </div>
    </div>
  );
}
