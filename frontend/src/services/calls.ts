import { UserError } from './errors';
import { push } from './push';
import { live, store } from './store';
import { millis } from './time';

export interface CallInfo {
  id: string;
  caller: string;
  callee: string;
  kind: 'stranger' | 'friend';
  state: 'ringing' | 'connecting' | 'active' | 'ended';
  connectedAt: number | null;
}

const toCall = (id: string, data: Record<string, unknown>): CallInfo =>
  ({
    ...data,
    id,
    connectedAt: data.connectedAt ? millis(data.connectedAt) : null,
  }) as CallInfo;

/**
 * The video relay hides each person's IP address from the other. Without a working relay
 * there are no calls: connecting directly would give those addresses away.
 */
export async function relayServers(): Promise<RTCIceServer[]> {
  const { doc, getDoc, db } = await store();
  const data = (await getDoc(doc(db, 'relay', 'current'))).data();
  if (!data || millis(data.expiresAt) < Date.now() + 60_000) {
    throw new UserError('Video calls aren’t set up yet. The video relay is missing.');
  }
  return data.iceServers as RTCIceServer[];
}

export const watchCall = (id: string, onChange: (call: CallInfo | null) => void) =>
  live(({ doc, onSnapshot, db }) =>
    onSnapshot(
      doc(db, 'calls', id),
      (snapshot) => {
        const data = snapshot.data();
        onChange(data ? toCall(id, data) : null);
      },
      () => onChange(null),
    ),
  );

export async function getCall(id: string): Promise<CallInfo | null> {
  const { doc, getDoc, db } = await store();
  const data = (await getDoc(doc(db, 'calls', id))).data();
  return data ? toCall(id, data) : null;
}

export async function sendSignal(place: string, from: string, signal: object) {
  const { addDoc, collection, serverTimestamp, db } = await store();
  await addDoc(collection(db, place, 'signals'), {
    from,
    data: JSON.stringify(signal),
    at: serverTimestamp(),
  });
}

export const watchSignals = (place: string, me: string, onSignal: (signal: unknown) => void) =>
  live(({ collection, onSnapshot, orderBy, query, db }) =>
    onSnapshot(query(collection(db, place, 'signals'), orderBy('at')), (snapshot) => {
      for (const change of snapshot.docChanges()) {
        const { from, data } = change.doc.data();
        if (change.type !== 'added' || from === me) continue;
        try {
          onSignal(JSON.parse(data));
        } catch {
          /* ignore anything malformed */
        }
      }
    }, () => {}),
  );

export async function markConnected(callId: string) {
  const { doc, serverTimestamp, updateDoc, db } = await store();
  // The other person may have done it already.
  await updateDoc(doc(db, 'calls', callId), {
    state: 'active',
    connectedAt: serverTimestamp(),
  }).catch(() => {});
}

export async function ringFriend(me: string, friend: string): Promise<string> {
  const { addDoc, collection, serverTimestamp, db } = await store();
  const call = await addDoc(collection(db, 'calls'), {
    participants: [me, friend], caller: me, callee: friend, kind: 'friend', state: 'ringing',
    createdAt: serverTimestamp(), connectedAt: null, endedAt: null, endedBy: '', waited: 0,
    duration: 0,
  }).catch(() => {
    throw new UserError('This friend can’t get calls right now.');
  });
  void push('call', friend, call.id);
  return call.id;
}

export async function answerCall(callId: string) {
  const { doc, updateDoc, db } = await store();
  await updateDoc(doc(db, 'calls', callId), { state: 'connecting' });
}

/** Friends calling me right now. Calls older than a minute were missed. */
export const watchIncoming = (me: string, onChange: (call: CallInfo | null) => void) =>
  live(({ collection, onSnapshot, query, where, db }) =>
    onSnapshot(
      query(collection(db, 'calls'), where('callee', '==', me), where('state', '==', 'ringing')),
      (snapshot) => {
        const ringing = snapshot.docs.find((d) => Date.now() - millis(d.data().createdAt) < 60_000);
        onChange(ringing ? toCall(ringing.id, ringing.data()) : null);
      },
      () => {},
    ),
  );
