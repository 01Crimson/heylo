import type { Profile } from '@/types/user';
import { UserError } from './errors';
import { store, type Store } from './store';
import { millis } from './time';

export type Role = 'moderator' | 'administrator';
export interface ReportRow {
  id: string; from: string; against: string; category: string; details: string; callId: string;
  messages: string[]; state: 'open' | 'resolved'; at: number; assignedTo: string; decision: string;
  /** Set when the report is about a post. Then callId holds the post's ID. */
  post?: 'feed' | 'wall';
  /** Set when it is about a comment, together with the author of the post. */
  comment?: string;
  owner?: string;
}
export interface AuditRow { id: string; by: string; action: string; target: string; note: string; at: number }
export interface BanRow { uid: string; until: number; permanent: boolean; reason: string }
export interface AppealRow { uid: string; text: string; state: string; answer: string; at: number }
type Action = 'suspend' | 'ban' | 'restore' | 'resolve' | 'assign' | 'appeal' | 'role';

export async function myRole(uid: string): Promise<Role | null> {
  const { doc, getDoc, db } = await store();
  return ((await getDoc(doc(db, 'admins', uid))).data()?.role as Role | undefined) ?? null;
}

/** Makes a change and writes it to the audit log in the same step. The rules require both. */
async function logged(
  by: string, action: Action, target: string, note: string,
  change: (s: Store, batch: ReturnType<Store['writeBatch']>, auditId: string) => void,
) {
  const s = await store();
  const batch = s.writeBatch(s.db);
  const entry = s.doc(s.collection(s.db, 'audit'));
  batch.set(entry, { by, action, target, note: note.slice(0, 1000), at: s.serverTimestamp() });
  change(s, batch, entry.id);
  await batch.commit();
}

export const suspend = (by: string, uid: string, days: number | null, reason: string) =>
  logged(by, days === null ? 'ban' : 'suspend', uid, reason, (s, batch, auditId) =>
    batch.set(s.doc(s.db, 'bans', uid), {
      until: s.Timestamp.fromMillis(Date.now() + (days ?? 36_500) * 86_400_000),
      permanent: days === null, reason, at: s.serverTimestamp(), auditId,
    }));

export const restore = (by: string, uid: string, note: string) =>
  logged(by, 'restore', uid, note, (s, batch, auditId) =>
    batch.set(s.doc(s.db, 'bans', uid), {
      until: s.Timestamp.fromMillis(0), permanent: false, reason: note, at: s.serverTimestamp(), auditId,
    }));

export const resolveReport = (by: string, r: ReportRow, decision: string) =>
  logged(by, 'resolve', r.against, decision, (s, batch, auditId) =>
    batch.update(s.doc(s.db, 'reports', r.id), { state: 'resolved', decision, assignedTo: by, auditId }));

export const assignReport = (by: string, r: ReportRow, to: string) =>
  logged(by, 'assign', r.against, to, (s, batch, auditId) =>
    batch.update(s.doc(s.db, 'reports', r.id), { assignedTo: to, auditId }));

export const answerAppeal = (by: string, uid: string, accepted: boolean, answer: string) =>
  logged(by, 'appeal', uid, answer, (s, batch, auditId) => {
    batch.update(s.doc(s.db, 'appeals', uid), { state: accepted ? 'accepted' : 'rejected', answer, auditId });
    if (accepted) {
      batch.set(s.doc(s.db, 'bans', uid), {
        until: s.Timestamp.fromMillis(0), permanent: false, reason: answer, at: s.serverTimestamp(), auditId,
      });
    }
  });

export const setRole = (by: string, uid: string, role: Role) =>
  logged(by, 'role', uid, role, (s, batch, auditId) =>
    batch.set(s.doc(s.db, 'admins', uid), { role, auditId }));

export async function removeRole(by: string, uid: string) {
  await logged(by, 'role', uid, 'removed', (s, batch) => batch.delete(s.doc(s.db, 'admins', uid)));
}

export async function openReports(): Promise<ReportRow[]> {
  const { collection, getDocs, limit, query, where, db } = await store();
  const found = await getDocs(query(collection(db, 'reports'), where('state', '==', 'open'), limit(100)));
  return found.docs.map((d) => ({ ...d.data(), id: d.id, at: millis(d.data().at) }) as ReportRow).sort((a, b) => a.at - b.at);
}

export async function openAppeals(): Promise<AppealRow[]> {
  const { collection, getDocs, limit, query, where, db } = await store();
  const found = await getDocs(query(collection(db, 'appeals'), where('state', '==', 'open'), limit(100)));
  return found.docs.map((d) => ({ ...d.data(), uid: d.id, at: millis(d.data().at) }) as AppealRow);
}

export async function recentAudit(): Promise<AuditRow[]> {
  const { collection, getDocs, limit, orderBy, query, db } = await store();
  const found = await getDocs(query(collection(db, 'audit'), orderBy('at', 'desc'), limit(50)));
  return found.docs.map((d) => ({ ...d.data(), id: d.id, at: millis(d.data().at) }) as AuditRow);
}

export interface Person { uid: string; profile: Profile; ban: BanRow | null; role: Role | null; history: AuditRow[]; reports: ReportRow[] }

export async function lookUp(username: string): Promise<Person> {
  const { collection, doc, getDoc, getDocs, limit, query, where, db } = await store();
  const name = username.trim().replace(/^@/, '').toLowerCase();
  const uid = /^[a-z0-9_]{3,20}$/.test(name) ? (await getDoc(doc(db, 'usernames', name))).data()?.uid : undefined;
  if (!uid) throw new UserError('We couldn’t find that username.');
  const [profile, ban, role, history, reports] = await Promise.all([
    getDoc(doc(db, 'profiles', uid)),
    getDoc(doc(db, 'bans', uid)),
    myRole(uid),
    getDocs(query(collection(db, 'audit'), where('target', '==', uid), limit(50))),
    getDocs(query(collection(db, 'reports'), where('against', '==', uid), limit(50))),
  ]);
  const b = ban.data();
  return {
    uid, role,
    profile: profile.data() as Profile,
    ban: b && millis(b.until) > Date.now() ? { uid, until: millis(b.until), permanent: b.permanent, reason: b.reason } : null,
    history: history.docs.map((d) => ({ ...d.data(), id: d.id, at: millis(d.data().at) }) as AuditRow).sort((x, y) => y.at - x.at),
    reports: reports.docs.map((d) => ({ ...d.data(), id: d.id, at: millis(d.data().at) }) as ReportRow).sort((x, y) => y.at - x.at),
  };
}

/** Every number is counted by the database when asked. */
export async function statistics(): Promise<{ label: string; value: string }[]> {
  const s = await store();
  const { average, collection, getAggregateFromServer, getCountFromServer, query, where, db } = s;
  const ago = (ms: number) => s.Timestamp.fromMillis(Date.now() - ms);
  const DAY = 86_400_000;
  const count = async (name: string, ...filters: Parameters<typeof query> extends [unknown, ...infer F] ? F : never) =>
    (await getCountFromServer(query(collection(db, name), ...filters))).data().count;
  const mean = async (field: string, kind?: string) => {
    const base = collection(db, 'calls');
    const result = await getAggregateFromServer(kind ? query(base, where('kind', '==', kind)) : base, { value: average(field) });
    return result.data().value;
  };
  const time = (seconds: number | null) =>
    seconds === null ? 'No calls yet' : seconds < 60 ? `${Math.round(seconds)} s` : `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`;
  const [users, online, calls, waiting, wait, length, daily, weekly, joined, reports, suspended, banned] = await Promise.all([
    count('profiles'),
    count('presence', where('at', '>', ago(5 * 60_000))),
    count('calls', where('state', '==', 'active')),
    count('sessions', where('state', '==', 'waiting')),
    mean('waited', 'stranger'),
    mean('duration'),
    count('presence', where('at', '>', ago(DAY))),
    count('presence', where('at', '>', ago(7 * DAY))),
    count('presence', where('joined', '>', ago(7 * DAY))),
    count('reports', where('state', '==', 'open')),
    count('bans', where('until', '>', ago(0))),
    count('bans', where('permanent', '==', true)),
  ]);
  return [
    { label: 'Registered users', value: users.toLocaleString() },
    { label: 'Online now', value: online.toLocaleString() },
    { label: 'Calls right now', value: calls.toLocaleString() },
    { label: 'Waiting for a match', value: waiting.toLocaleString() },
    { label: 'Average wait', value: time(wait) },
    { label: 'Average call', value: time(length) },
    { label: 'Active today', value: daily.toLocaleString() },
    { label: 'Active this week', value: weekly.toLocaleString() },
    { label: 'New this week', value: joined.toLocaleString() },
    { label: 'Open reports', value: reports.toLocaleString() },
    { label: 'Suspended', value: Math.max(0, suspended - banned).toLocaleString() },
    { label: 'Banned', value: banned.toLocaleString() },
  ];
}
