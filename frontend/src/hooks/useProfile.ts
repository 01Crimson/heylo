import { useEffect, useState } from 'react';
import { getProfile } from '@/services/social';
import type { Profile } from '@/types/user';

/** undefined while loading, null when the account is gone. */
export function useProfile(uid: string): Profile | null | undefined {
  const [found, setFound] = useState<{ uid: string; profile: Profile | null }>();
  useEffect(() => {
    let current = true;
    void getProfile(uid).then((profile) => current && setFound({ uid, profile }));
    return () => {
      current = false;
    };
  }, [uid]);
  return found?.uid === uid ? found.profile : undefined;
}
