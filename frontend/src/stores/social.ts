import { create } from 'zustand';
import { watchIncoming, type CallInfo } from '@/services/calls';
import { keepPresence } from '@/services/presence';
import { mark, watchBlocks, watchConversations, watchFriendships } from '@/services/social';
import type { Conversation, Friendship } from '@/types/social';
import type { Privacy } from '@/types/user';

interface SocialStore {
  ready: boolean;
  friendships: Friendship[];
  conversations: Conversation[];
  blocked: { uid: string; name: string }[];
  incoming: CallInfo | null;
}

export const useSocial = create<SocialStore>()(() => ({
  ready: false, friendships: [], conversations: [], blocked: [], incoming: null,
}));

/** Live friends, messages and calls for as long as someone is logged in. */
export function watchSocial(me: string, privacy: Privacy): () => void {
  const set = useSocial.setState;
  const stops = [
    watchFriendships(me, (friendships) => set({ friendships, ready: true })),
    watchBlocks(me, (blocked) => set({ blocked })),
    watchIncoming(me, (incoming) => set({ incoming })),
    keepPresence(me, privacy),
    watchConversations(me, (conversations) => {
      set({ conversations });
      for (const c of conversations) {
        if (c.lastFrom !== me && (c.delivered[me] ?? 0) < c.lastAt) void mark(me, c.id, 'delivered');
      }
    }),
  ];
  return () => {
    stops.forEach((stop) => stop());
    set(useSocial.getInitialState());
  };
}

// With read receipts off, what I have read is remembered on this device only.
const localKey = (id: string) => `heylo-read-${id}`;
export function rememberRead(id: string) {
  try {
    localStorage.setItem(localKey(id), String(Date.now()));
  } catch {
    /* storage is blocked */
  }
}
function localRead(id: string): number {
  try {
    return Number(localStorage.getItem(localKey(id)));
  } catch {
    return 0;
  }
}

export const isUnread = (c: Conversation, me: string) =>
  c.lastFrom !== me && c.lastAt > Math.max(c.read[me] ?? 0, localRead(c.id));

export const requestsFor = (friendships: Friendship[], me: string) =>
  friendships.filter((f) => f.state === 'pending' && f.from !== me);
