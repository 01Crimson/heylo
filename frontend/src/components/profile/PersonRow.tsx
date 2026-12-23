import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui';
import { useProfile } from '@/hooks/useProfile';
import { Avatar } from './Avatar';

/** One person in a list. */
export function PersonRow({ uid, online, detail, children, onOpen }: { uid: string; online?: boolean; detail?: ReactNode; children?: ReactNode; onOpen?: () => void }) {
  const profile = useProfile(uid);
  const name = profile === null ? 'Deleted account' : profile?.displayName;
  const text = (
    <>
      <span className="relative shrink-0">
        <Avatar photo={profile?.photo ?? ''} name={name ?? ''} size={48} />
        {online && <span role="img" aria-label="Online" className="absolute right-0 bottom-0 size-3.5 rounded-full border-2 border-bg bg-[#10b981]" />}
      </span>
      <span className="min-w-0 flex-1">
        {name ? <span className="block truncate font-semibold">{name}</span> : <Skeleton className="h-4 w-28" />}
        <span className="text-note block truncate text-ink-2">{detail ?? (profile && `@${profile.username}`)}</span>
      </span>
    </>
  );
  return (
    <div className="flex items-center gap-2 px-4 py-2.5">
      {onOpen ? (
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl text-left">
          {text}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3">{text}</div>
      )}
      {children}
    </div>
  );
}
