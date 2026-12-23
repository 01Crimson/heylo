import { Database, Flame, Globe, RefreshCw, type LucideIcon } from 'lucide-react';
import { useEffect } from 'react';
import { Button, Skeleton } from '@/components/ui';
import { useServiceStatus } from '@/stores/serviceStatus';
import { cx } from '@/utils/cx';

type Look = { text: string; color: string; fix?: string };

const up: Look = { text: 'Running', color: 'text-good' };
const offline: Look = {
  text: 'Not reachable',
  color: 'text-bad',
  fix: 'Check your internet connection, then check again.',
};
const firebaseLooks = {
  up,
  offline,
  not_set_up: {
    text: 'Not connected',
    color: 'text-warn',
    fix: 'Add a Web app in Firebase project settings, then publish the site again.',
  },
};
const databaseLooks = {
  up,
  offline,
  not_created: {
    text: 'Not created',
    color: 'text-warn',
    fix: 'Create the Firestore database in the Firebase console.',
  },
  rules_missing: {
    text: 'Rules missing',
    color: 'text-warn',
    fix: 'Paste firestore.rules into Firestore, under Rules, and publish.',
  },
  unknown: { text: 'Unknown', color: 'text-ink-3' },
};

/** Real answers from Firebase. Nothing here is assumed. */
export function ServiceStatus() {
  const { checking, status, check } = useServiceStatus();
  useEffect(() => {
    void check();
  }, [check]);

  const lines: { icon: LucideIcon; name: string; look: Look | null }[] = [
    { icon: Globe, name: 'Website', look: up },
    { icon: Flame, name: 'Firebase', look: status && firebaseLooks[status.firebase] },
    { icon: Database, name: 'Database', look: status && databaseLooks[status.database] },
  ];

  return (
    <section aria-labelledby="service-status" className="glass w-full rounded-[1.75rem] p-5">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 id="service-status" className="text-headline">
          Service status
        </h2>
        <Button
          variant="plain"
          icon={RefreshCw}
          loading={checking}
          onClick={() => void check()}
          className="-mr-3 px-3!"
        >
          Check again
        </Button>
      </div>
      <ul aria-live="polite" aria-busy={checking}>
        {lines.map(({ icon: Icon, name, look }) => (
          <li key={name} className="flex gap-3.5 py-2.5 [&+li]:border-t [&+li]:border-line">
            <Icon size={20} className="mt-0.5 shrink-0 text-ink-2" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium">{name}</span>
                {look ? (
                  <span className={cx('text-[0.9375rem] font-medium', look.color)}>{look.text}</span>
                ) : (
                  <Skeleton className="h-4 w-20" />
                )}
              </div>
              {look?.fix && <p className="text-note mt-0.5 text-ink-2">{look.fix}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
