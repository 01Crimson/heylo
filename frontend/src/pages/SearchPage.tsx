import { Search, SearchX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { FormError } from '@/components/forms';
import { PersonRow } from '@/components/profile/PersonRow';
import { ListGroup, Skeleton, StateView } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { PageHeader } from '@/layouts/PageHeader';
import { searchPeople } from '@/services/social';
import { useSession } from '@/stores/session';
import { useSocial } from '@/stores/social';

export default function SearchPage() {
  const navigate = useNavigate();
  const me = useSession((s) => s.uid);
  const { friendships, blocked } = useSocial();
  // Kept in the address, so going back from a profile shows the same results.
  const [params, setParams] = useSearchParams();
  const text = params.get('q') ?? '';
  const [found, setFound] = useState<{ text: string; uids: string[] } | null>(null);
  const { error, run } = useAction();
  const wanted = text.trim();

  useEffect(() => {
    if (wanted.length < 2) return;
    let current = true;
    const timer = setTimeout(() => void run(async () => {
      const uids = await searchPeople(me, wanted);
      if (current) setFound({ text: wanted, uids });
    }), 350);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [me, wanted, run]);

  const ready = found?.text === wanted;
  const people = ready ? found.uids.filter((uid) => !blocked.some((b) => b.uid === uid)) : [];
  const relation = (uid: string) => {
    const f = friendships.find((x) => x.other === uid);
    return !f ? undefined : f.state === 'accepted' ? 'Friend' : f.from === me ? 'Request sent' : 'Wants to be your friend';
  };
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Search" back="/feed" />
      <label className="flex min-h-12 items-center gap-3 rounded-full border border-line bg-fill px-4 focus-within:outline-2 focus-within:outline-[var(--focus)]">
        <Search size={19} className="text-ink-2" aria-hidden="true" />
        <input type="search" aria-label="Search people" placeholder="Name or username" autoFocus autoComplete="off" autoCapitalize="none" maxLength={30} value={text} onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3" />
      </label>
      <div className="mt-4" aria-live="polite">
        <FormError>{error}</FormError>
        {wanted.length < 2 ? (
          <StateView icon={Search} title="Find people">Type at least two letters of a name or username.</StateView>
        ) : !ready ? (
          !error && <Skeleton className="h-16 rounded-3xl!" />
        ) : people.length === 0 ? (
          <StateView icon={SearchX} title="No one found">Check the spelling. Some people choose not to appear in search.</StateView>
        ) : (
          <ListGroup>
            {people.map((uid) => {
              const detail = relation(uid);
              return <PersonRow key={uid} uid={uid} {...(detail ? { detail } : {})} onOpen={() => void navigate(`/people/${uid}`)} />;
            })}
          </ListGroup>
        )}
      </div>
    </div>
  );
}
