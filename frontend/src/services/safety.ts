import { errorCode, UserError } from './errors';
import { pairId } from './social';
import { store } from './store';

export interface ReportInput {
  me: string;
  against: string;
  category: string;
  details: string;
  /** The call it happened in, or empty for a friend. */
  callId: string;
  messages: string[];
}

export async function report(input: ReportInput) {
  const { me, against, callId } = input;
  const { doc, serverTimestamp, setDoc, db } = await store();
  const id = callId ? `${callId}_${me}` : `f_${pairId(me, against)}_${me}`;
  await setDoc(doc(db, 'reports', id), {
    from: me,
    against,
    category: input.category,
    details: input.details.trim().slice(0, 1000),
    callId,
    messages: input.messages.slice(-20).map((m) => m.slice(0, 380)),
    state: 'open',
    at: serverTimestamp(),
    assignedTo: '',
    decision: '',
    auditId: '',
  }).catch((error: unknown) => {
    if (errorCode(error) !== 'permission-denied') throw error;
    throw new UserError('You already reported this person. Our moderators will look at it.');
  });
}

export async function appeal(me: string, text: string) {
  const { doc, serverTimestamp, setDoc, db } = await store();
  await setDoc(doc(db, 'appeals', me), {
    text: text.trim(), state: 'open', answer: '', at: serverTimestamp(), auditId: '',
  });
}

export async function getAppeal(me: string): Promise<{ state: string; answer: string } | null> {
  const { doc, getDoc, db } = await store();
  const data = (await getDoc(doc(db, 'appeals', me))).data();
  return data ? { state: data.state, answer: data.answer } : null;
}

const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+(?:\.[\w-]+)*\.(?:com|net|org|io|gg|me|ru|xyz|link|app|co|ph|tv|info|site|online|top|cc|ly)\b(?:\/\S*)?/gi;

/** Strangers can't send each other links: most of those are scams. */
export const withoutLinks = (text: string) => text.replace(LINK, '[link removed]');
