import { create } from 'zustand';
import {
  answerCall, getCall, markConnected, relayServers, ringFriend, sendSignal, watchCall, watchSignals,
  type CallInfo,
} from '@/services/calls';
import { errorMessage } from '@/services/errors';
import { endCall, loadPreferences, search, type Search } from '@/services/matching';
import { withoutLinks } from '@/services/safety';
import { getProfile } from '@/services/social';
import type { Preferences } from '@/types/social';
import type { Profile } from '@/types/user';
import { PeerCall, type PeerMessage, type Quality } from '@/webrtc/PeerCall';
import { useDeviceSettings, videoProfile } from './deviceSettings';
import { useMedia } from './media';
import { useSession } from './session';

export type CallPhase = 'idle' | 'searching' | 'found' | 'ringing' | 'connecting' | 'talking' | 'reconnecting';

export interface ChatLine {
  id: string;
  mine: boolean;
  text: string;
  at: number;
}

interface CallStore {
  phase: CallPhase;
  searchStartedAt: number;
  prefs: Preferences | null;
  callId: string;
  kind: 'stranger' | 'friend';
  otherUid: string;
  other: Profile | null;
  remote: MediaStream | null;
  remoteCamera: boolean;
  remoteMicrophone: boolean;
  quality: Quality;
  connectedAt: number;
  chat: ChatLine[];
  unread: number;
  chatOpen: boolean;
  otherTypingAt: number;
  revealed: boolean;
  /** The last person, kept briefly so they can still be reported after the call. */
  last: { uid: string; name: string; callId: string; messages: string[] } | null;
  notice: string;

  startSearch: () => Promise<void>;
  callFriend: (uid: string) => Promise<void>;
  answer: (call: CallInfo) => Promise<void>;
  /** Ends this call and looks for someone new. Camera and microphone stay as they are. */
  next: () => Promise<void>;
  /** Ends everything and turns the camera and microphone off. */
  leave: (notice?: string) => Promise<void>;
  say: (text: string) => boolean;
  typing: () => void;
  openChat: (open: boolean) => void;
  reveal: () => void;
  clearNotice: () => void;
}

const nothing = {
  callId: '', otherUid: '', other: null, remote: null, remoteCamera: true, remoteMicrophone: true,
  quality: 'unknown' as Quality, connectedAt: 0, chat: [], unread: 0, chatOpen: false,
  otherTypingAt: 0, revealed: false,
};
const FOUND_MS = 2200;
const RING_MS = 40_000;
const RECENT_MS = 10 * 60_000;

let peer: PeerCall | null = null;
let searching: Search | null = null;
let stopWatching: (() => void)[] = [];
let timers: ReturnType<typeof setTimeout>[] = [];
let recent: { uid: string; at: number }[] = [];
let incomingTimes: number[] = [];
const outgoingTimes: number[] = [];
/** Goes up whenever a call or search starts or stops, so late answers can be ignored. */
let round = 0;

/** At most five messages in five seconds. */
const tooFast = (times: number[]) => {
  const now = Date.now();
  while (times[0] !== undefined && now - times[0] > 5000) times.shift();
  if (times.length >= 5) return true;
  times.push(now);
  return false;
};

export const useCall = create<CallStore>()((set, get) => {
  function hangUp() {
    round += 1;
    const { callId, connectedAt, otherUid, other, chat, kind } = get();
    peer?.close();
    peer = null;
    stopWatching.forEach((stop) => stop());
    stopWatching = [];
    timers.forEach(clearTimeout);
    timers = [];
    if (callId) {
      const seconds = connectedAt ? (Date.now() - connectedAt) / 1000 : 0;
      void endCall(callId, useSession.getState().uid, seconds).catch(() => {});
      if (kind === 'stranger') recent = [...recent, { uid: otherUid, at: Date.now() }].slice(-10);
      set({
        last: {
          uid: otherUid,
          name: other?.displayName ?? 'this person',
          callId,
          messages: chat.map((line) => `${line.mine ? 'Me' : 'Them'}: ${line.text}`),
        },
      });
    }
    set(nothing);
  }

  async function connect(call: CallInfo) {
    const mine = round;
    const me = useSession.getState().uid;
    const media = useMedia.getState();
    const [iceServers, stream] = await Promise.all([relayServers(), media.start()]);
    if (mine !== round) return;
    if (!stream) return get().leave('Heylo needs your microphone to make a call.');

    const settings = useDeviceSettings.getState();
    peer = new PeerCall({
      iceServers,
      relayOnly: true,
      caller: call.caller === me,
      maxBitrate: videoProfile(settings).bitrate,
      stream,
      send: (signal) => void sendSignal(`calls/${call.id}`, me, signal).catch(() => {}),
      onStream: (remote) => set({ remote: new MediaStream(remote.getTracks()) }),
      onQuality: (quality) => set({ quality }),
      onMessage: receive,
      onState: (state) => {
        if (state === 'failed') {
          return void drop('The connection was lost.');
        }
        if (state === 'reconnecting') return set({ phase: 'reconnecting' });
        if (!get().connectedAt) {
          set({ connectedAt: Date.now() });
          void markConnected(call.id);
        }
        if (get().phase !== 'found') set({ phase: 'talking' });
        tellMedia();
      },
    });
    stopWatching.push(watchSignals(`calls/${call.id}`, me, (signal) => peer?.receive(signal)));
  }

  /** The call ended without me pressing anything. */
  async function drop(notice: string) {
    if (get().kind === 'stranger') {
      set({ notice });
      await get().next();
    } else await get().leave(notice);
  }

  const tellMedia = () => {
    const { camera, microphone } = useMedia.getState();
    peer?.sendMessage({ type: 'media', cam: camera, mic: microphone });
  };

  function receive(message: PeerMessage) {
    if (message.type === 'typing') return set({ otherTypingAt: Date.now() });
    if (message.type === 'media') {
      return set({ remoteCamera: message.cam, remoteMicrophone: message.mic });
    }
    if (message.type !== 'chat') return;
    // The other browser is not trusted to limit itself.
    if (tooFast(incomingTimes)) return;
    const { chat, chatOpen, unread, kind } = get();
    const text = kind === 'stranger' ? withoutLinks(message.text) : message.text;
    set({
      chat: [...chat, { id: message.id, mine: false, text, at: Date.now() }].slice(-200),
      unread: chatOpen ? 0 : unread + 1,
      otherTypingAt: 0,
    });
  }

  async function open(callId: string, phase: CallPhase) {
    const mine = round;
    const me = useSession.getState().uid;
    const call = await getCall(callId);
    if (mine !== round) return;
    if (!call || call.state === 'ended') return drop('They left.');
    const otherUid = call.caller === me ? call.callee : call.caller;
    incomingTimes = [];
    set({ ...nothing, phase, callId, kind: call.kind, otherUid });
    void getProfile(otherUid).then((other) => mine === round && set({ other }));

    let connecting = false;
    const begin = (now: CallInfo) => {
      if (connecting) return;
      connecting = true;
      connect(now).catch((error: unknown) => {
        if (mine === round) void get().leave(errorMessage(error));
      });
    };
    stopWatching.push(
      watchCall(callId, (now) => {
        if (mine !== round) return;
        if (!now || now.state === 'ended') {
          return void drop(get().phase === 'ringing' ? 'No answer.' : 'They left the call.');
        }
        if (now.state === 'ringing') return;
        if (get().phase === 'ringing') set({ phase: 'connecting' });
        begin(now);
      }),
    );
    if (phase === 'found') {
      timers.push(
        setTimeout(() => set({ phase: get().connectedAt ? 'talking' : 'connecting' }), FOUND_MS),
      );
    }
  }

  // Camera or microphone changes reach the other person without a new connection.
  useMedia.subscribe((now, before) => {
    if (!peer || !now.stream) return;
    if (now.stream !== before.stream) {
      void peer.replaceTrack('video', now.stream.getVideoTracks()[0] ?? null);
      void peer.replaceTrack('audio', now.stream.getAudioTracks()[0] ?? null);
    }
    if (now.camera !== before.camera || now.microphone !== before.microphone) tellMedia();
  });

  return {
    ...nothing,
    phase: 'idle',
    kind: 'stranger',
    searchStartedAt: 0,
    prefs: null,
    last: null,
    notice: '',
    startSearch: async () => {
      if (get().phase !== 'idle') return;
      const mine = ++round;
      const { uid, profile, account } = useSession.getState();
      if (!profile || !account) return;
      set({ ...nothing, phase: 'searching', kind: 'stranger', searchStartedAt: Date.now() });
      try {
        // Checked first, so nobody is matched into a call that cannot work.
        const [prefs] = await Promise.all([loadPreferences(uid), relayServers()]);
        if (!(await useMedia.getState().start())) {
          throw new Error('media');
        }
        if (mine !== round) return;
        set({ prefs });
        const wanted = prefs.sameCountry
          ? { ...prefs, countries: [account.country] }
          : prefs;
        const met = recent.filter((r) => Date.now() - r.at < RECENT_MS).map((r) => r.uid);
        const started = await search(
          uid, profile, wanted, met,
          (callId) => {
            searching = null;
            if (mine === round) void open(callId, 'found');
          },
          (error) => mine === round && void get().leave(errorMessage(error)),
        );
        if (mine !== round) await started.cancel();
        else if (get().phase === 'searching') searching = started;
      } catch (error) {
        if (mine !== round) return;
        const noMedia = error instanceof Error && error.message === 'media';
        await get().leave(
          noMedia ? 'Allow your camera and microphone to start matching.' : errorMessage(error),
        );
      }
    },
    callFriend: async (uid) => {
      if (get().phase !== 'idle') return;
      const mine = ++round;
      set({ ...nothing, phase: 'ringing', kind: 'friend', otherUid: uid });
      try {
        await relayServers();
        if (!(await useMedia.getState().start())) throw new Error('media');
        const callId = await ringFriend(useSession.getState().uid, uid);
        if (mine !== round) return void endCall(callId, useSession.getState().uid, 0);
        await open(callId, 'ringing');
        timers.push(
          setTimeout(() => {
            if (get().phase === 'ringing') void get().leave('No answer.');
          }, RING_MS),
        );
      } catch (error) {
        if (mine === round) {
          await get().leave(
            error instanceof Error && error.message === 'media'
              ? 'Allow your camera and microphone to make a call.'
              : errorMessage(error),
          );
        }
      }
    },
    answer: async (call) => {
      if (get().phase !== 'idle') await get().leave();
      round += 1;
      try {
        await useMedia.getState().start();
        await answerCall(call.id);
        await open(call.id, 'connecting');
      } catch {
        await get().leave('That call has already ended.');
      }
    },
    next: async () => {
      hangUp();
      set({ phase: 'idle' });
      await get().startSearch();
    },
    leave: async (notice = '') => {
      const waiting = searching;
      searching = null;
      hangUp();
      useMedia.getState().stop();
      set({ phase: 'idle', notice });
      await waiting?.cancel();
    },
    say: (raw) => {
      const text = (get().kind === 'stranger' ? withoutLinks(raw) : raw).trim().slice(0, 500);
      if (!text || tooFast(outgoingTimes)) return false;
      const id = crypto.randomUUID();
      if (!peer?.sendMessage({ type: 'chat', id, text })) return false;
      set({ chat: [...get().chat, { id, mine: true, text, at: Date.now() }].slice(-200) });
      return true;
    },
    typing: () => void peer?.sendMessage({ type: 'typing' }),
    openChat: (chatOpen) => set({ chatOpen, ...(chatOpen ? { unread: 0 } : {}) }),
    reveal: () => set({ revealed: true }),
    clearNotice: () => set({ notice: '' }),
  };
});
