// Tells the app where the notification service is.
import { Timestamp } from 'firebase-admin/firestore';
import { db } from './lib.mjs';

const url = process.env.PUSH_URL ?? '';
if (!/^https:\/\/[\w.-]+\.workers\.dev\/?$/.test(url)) throw new Error('Cloudflare did not report an address.');
await db.doc('system/push').set({ url, at: Timestamp.now() });
console.log('Phone notifications are on.');
