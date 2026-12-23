// Makes the first administrator. After that, administrators manage roles inside Heylo.
import { FieldValue } from 'firebase-admin/firestore';
import { db } from './lib.mjs';

const username = (process.env.HEYLO_USERNAME ?? '').trim().replace(/^@/, '').toLowerCase();
if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new Error('Enter a Heylo username.');
const uid = (await db.doc(`usernames/${username}`).get()).data()?.uid;
if (!uid) throw new Error('Nobody on Heylo has that username.');
const entry = db.collection('audit').doc();
const batch = db.batch();
batch.set(entry, { by: 'github', action: 'role', target: uid, note: 'administrator', at: FieldValue.serverTimestamp() });
batch.set(db.doc(`admins/${uid}`), { role: 'administrator', auditId: entry.id });
await batch.commit();
console.log('Done. Open Heylo > Settings > Moderation.');
