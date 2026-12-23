import type { PeerMessage } from '@/webrtc/PeerCall';
import { PeerCall } from '@/webrtc/PeerCall';
import { relayServers, sendSignal, watchSignals } from './calls';
import { UserError } from './errors';
import { push } from './push';
import { getProfile } from './social';
import { live, store } from './store';
import { millis } from './time';

/** The host's phone sends the video to each viewer by itself, so there has to be a limit. */
export const MAX_VIEWERS = 6;
const BITRATE = 700_000;
const BEAT_MS = 30_000;
export const LIVE_BEAT_LIMIT = 80_000;

export interface LiveLine { id: string; name: string; text: string; uid?: string }

async function clearViewer(host: string, viewer: string) {
  const s = await store();
  const place = s.doc(s.db, 'live', host, 'viewers', viewer);
  const signals = await s.getDocs(s.query(s.collection(place, 'signals'), s.limit(300)));
  const batch = s.writeBatch(s.db);
  signals.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(place);
  await batch.commit();
}

interface HostEvents {
  onViewers: (uids: string[]) => void;
  onLine: (line: LiveLine) => void;
  onHeart: () => void;
}

/** Goes live for friends. */
export async function startLive(me: string, myName: string, title: string, friends: string[], stream: MediaStream, events: HostEvents) {
  const iceServers = await relayServers();
  const s = await store();
  const place = s.doc(s.db, 'live', me);
  // Left over from a live video that ended without a goodbye.
  const old = await s.getDocs(s.collection(place, 'viewers'));
  await Promise.all(old.docs.map((d) => clearViewer(me, d.id)));

  let startedAt: unknown = s.serverTimestamp();
  const beat = () => s.setDoc(place, { title: title.trim().slice(0, 80), startedAt, beat: s.serverTimestamp() });
  await beat();
  startedAt = s.Timestamp.fromMillis(Date.now() - 60_000);
  const timer = setInterval(() => void beat().catch(() => {}), BEAT_MS);
  // Repeated, because someone who has just joined can't receive it yet.
  const counter = setInterval(() => announce(), 3000);

  const peers = new Map<string, { peer: PeerCall; stop: () => void; connected: boolean }>();
  const refused = new Set<string>();
  const last = new Map<string, number>();
  let media = stream;
  let over = false;

  const everyone = (message: PeerMessage, except = '') =>
    peers.forEach(({ peer }, uid) => uid !== except && peer.sendMessage(message));
  const announce = () => {
    const uids = [...peers].filter(([, p]) => p.connected).map(([uid]) => uid);
    events.onViewers(uids);
    everyone({ type: 'viewers', count: uids.length });
  };
  const drop = (uid: string) => {
    const known = peers.get(uid);
    if (!known) return;
    peers.delete(uid);
    known.stop();
    known.peer.close();
    announce();
  };
  const join = (uid: string) => {
    drop(uid);
    if (over) return;
    if (refused.has(uid) || peers.size >= MAX_VIEWERS) return void clearViewer(me, uid).catch(() => {});
    const signals = `live/${me}/viewers/${uid}`;
    const peer = new PeerCall({
      iceServers,
      relayOnly: true,
      caller: true,
      maxBitrate: BITRATE,
      stream: media,
      send: (signal) => void sendSignal(signals, me, signal).catch(() => {}),
      onStream: () => {},
      onQuality: () => {},
      onState: (state) => {
        const known = peers.get(uid);
        if (known?.peer !== peer) return;
        if (state === 'failed') {
          drop(uid);
          return void clearViewer(me, uid).catch(() => {});
        }
        known.connected = state === 'connected';
        announce();
      },
      onMessage: (message) => {
        // A viewer is not trusted to limit itself, or to say who it is.
        const now = Date.now();
        if (now - (last.get(uid) ?? 0) < (message.type === 'heart' ? 150 : 700)) return;
        last.set(uid, now);
        if (message.type === 'heart') {
          events.onHeart();
          everyone(message, uid);
        } else if (message.type === 'chat') {
          void getProfile(uid).then((profile) => {
            const line = { id: crypto.randomUUID(), name: profile?.displayName ?? 'Someone', text: message.text.slice(0, 200) };
            events.onLine({ ...line, uid });
            everyone({ type: 'chat', ...line });
          });
        }
      },
    });
    peers.set(uid, { peer, connected: false, stop: watchSignals(signals, me, (signal) => peer.receive(signal)) });
  };

  const stopWatching = live((sdk) =>
    sdk.onSnapshot(sdk.collection(sdk.db, 'live', me, 'viewers'), (snapshot) => {
      for (const change of snapshot.docChanges()) {
        if (change.type === 'removed') drop(change.doc.id);
        else join(change.doc.id);
      }
    }, () => {}),
  );

  for (const friend of friends.slice(0, 50)) {
    const id = `live_live_${me}`;
    void s
      .setDoc(s.doc(s.db, 'alerts', friend, 'items', id), { from: me, kind: 'live', post: 'live', place: '', at: s.serverTimestamp() })
      .then(() => push('alert', friend, id))
      .catch(() => {});
  }

  return {
    say: (text: string) => {
      const line = { id: crypto.randomUUID(), name: myName, text: text.trim().slice(0, 200) };
      if (!line.text) return;
      events.onLine(line);
      everyone({ type: 'chat', ...line });
    },
    /** Takes someone out. They can't come back to this live video. */
    remove: (uid: string) => {
      refused.add(uid);
      drop(uid);
      void clearViewer(me, uid).catch(() => {});
    },
    replace: (next: MediaStream) => {
      media = next;
      peers.forEach(({ peer }) => {
        void peer.replaceTrack('video', next.getVideoTracks()[0] ?? null);
        void peer.replaceTrack('audio', next.getAudioTracks()[0] ?? null);
      });
    },
    stop: async () => {
      if (over) return;
      over = true;
      clearInterval(timer);
      clearInterval(counter);
      stopWatching();
      const uids = [...peers.keys()];
      uids.forEach(drop);
      await s.deleteDoc(place);
      await Promise.allSettled(uids.map((uid) => clearViewer(me, uid)));
    },
  };
}
export type LiveHost = Awaited<ReturnType<typeof startLive>>;

interface ViewerEvents {
  onStream: (stream: MediaStream) => void;
  onLine: (line: LiveLine) => void;
  onHeart: () => void;
  onViewers: (count: number) => void;
  onState: (state: 'connected' | 'reconnecting') => void;
  onEnd: (reason: string) => void;
}

/** Watches a friend's live video. My own camera and microphone stay off. */
export async function watchLive(me: string, host: string, events: ViewerEvents) {
  const s = await store();
  const data = (await s.getDoc(s.doc(s.db, 'live', host)).catch(() => null))?.data();
  if (!data || Date.now() - millis(data.beat) > LIVE_BEAT_LIMIT) throw new UserError('This live video has ended.');
  const iceServers = await relayServers();
  await clearViewer(host, me);
  const place = `live/${host}/viewers/${me}`;
  await s.setDoc(s.doc(s.db, place), { at: s.serverTimestamp() }).catch(() => {
    throw new UserError('You can’t watch this live video.');
  });

  let over = false;
  let connected = false;
  const stops: (() => void)[] = [];
  const stop = () => {
    if (over) return;
    over = true;
    stops.forEach((f) => f());
    peer.close();
    void clearViewer(host, me).catch(() => {});
  };
  const end = (reason: string) => {
    if (over) return;
    stop();
    events.onEnd(reason);
  };
  const peer = new PeerCall({
    iceServers,
    relayOnly: true,
    caller: false,
    maxBitrate: BITRATE,
    stream: new MediaStream(),
    send: (signal) => void sendSignal(place, me, signal).catch(() => {}),
    onStream: (stream) => events.onStream(new MediaStream(stream.getTracks())),
    onQuality: () => {},
    onState: (state) => {
      if (state === 'failed') return end('The connection was lost.');
      connected ||= state === 'connected';
      events.onState(state === 'connected' ? 'connected' : 'reconnecting');
    },
    onMessage: (message) => {
      if (message.type === 'chat') events.onLine({ id: message.id, name: message.name ?? '', text: message.text });
      if (message.type === 'heart') events.onHeart();
      if (message.type === 'viewers') events.onViewers(message.count);
    },
  });
  stops.push(
    watchSignals(place, me, (signal) => peer.receive(signal)),
    live((sdk) =>
      sdk.onSnapshot(
        sdk.doc(sdk.db, place),
        // My entry disappears when the host stops, removes me, or has no room.
        (snapshot) => {
          if (!snapshot.exists() && !snapshot.metadata.fromCache) {
            end(connected ? 'This live video has ended.' : 'This live video is full right now. Try again in a while.');
          }
        },
        () => end('This live video has ended.'),
      ),
    ),
    live((sdk) =>
      sdk.onSnapshot(
        sdk.doc(sdk.db, 'live', host),
        (snapshot) => {
          if (!snapshot.exists() && !snapshot.metadata.fromCache) end('This live video has ended.');
        },
        () => end('This live video has ended.'),
      ),
    ),
  );
  return {
    stop,
    say: (text: string) => peer.sendMessage({ type: 'chat', id: crypto.randomUUID(), text: text.trim().slice(0, 200) }),
    heart: () => peer.sendMessage({ type: 'heart' }),
  };
}
export type LiveViewer = Awaited<ReturnType<typeof watchLive>>;
