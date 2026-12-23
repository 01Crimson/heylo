import { Database, RefreshCw, Server, Zap, type LucideIcon } from 'lucide-react';
import { useEffect } from 'react';
import { Button, Skeleton } from '@/components/ui';
import { useSystemStatus } from '@/stores/systemStatus';
import { cx } from '@/utils/cx';

const looks = {
  up: { text: 'Running', color: 'text-good' },
  down: { text: 'Not reachable', color: 'text-bad' },
  needs_migration: { text: 'Needs migration', color: 'text-warn' },
  unknown: { text: 'Unknown', color: 'text-ink-3' },
} as const;

interface Line {
  icon: LucideIcon;
  name: string;
  status: keyof typeof looks;
  latency?: number | null;
  fix?: string;
}

/** Live results from /api/v1/health/ready. Nothing here is assumed. */
export function ServerStatus() {
  const { phase, readiness, check } = useSystemStatus();
  useEffect(() => {
    void check();
  }, [check]);

  const database = readiness?.database;
  const redis = readiness?.redis;
  const lines: Line[] = [
    {
      icon: Server,
      name: 'API server',
      status: readiness ? 'up' : 'down',
      fix: 'Start it from the backend folder. The README has the command.',
    },
    {
      icon: Database,
      name: 'MySQL',
      status: database?.status ?? 'unknown',
      latency: database?.latency_ms,
      fix:
        database?.status === 'needs_migration'
          ? 'Run “alembic upgrade head” in the backend folder.'
          : 'Start MySQL in XAMPP, then check the MYSQL values in .env.',
    },
    {
      icon: Zap,
      name: 'Redis',
      status: redis?.status ?? 'unknown',
      latency: redis?.latency_ms,
      fix: 'Start Redis, then check the REDIS values in .env.',
    },
  ];
  const checking = phase === 'checking';
  const firstCheck = checking && !readiness;

  return (
    <section aria-labelledby="server-status" className="glass w-full rounded-[1.75rem] p-5">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 id="server-status" className="text-headline">
          Server status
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
        {lines.map(({ icon: Icon, name, status, latency, fix }) => (
          <li key={name} className="flex gap-3.5 py-2.5 [&+li]:border-t [&+li]:border-line">
            <Icon size={20} className="mt-0.5 shrink-0 text-ink-2" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium">{name}</span>
                {firstCheck ? (
                  <Skeleton className="h-4 w-20" />
                ) : (
                  <span className={cx('text-[0.9375rem] font-medium', looks[status].color)}>
                    {looks[status].text}
                    {latency != null && (
                      <span className="ml-1.5 font-normal text-ink-3 tabular-nums">
                        {latency < 1 ? '<1' : Math.round(latency)} ms
                      </span>
                    )}
                  </span>
                )}
              </div>
              {!firstCheck && (status === 'down' || status === 'needs_migration') && (
                <p className="text-note mt-0.5 text-ink-2">{fix}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
