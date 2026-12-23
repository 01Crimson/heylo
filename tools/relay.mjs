// Gets new short-lived passwords for the video relay (Cloudflare TURN) and saves them where
// members can read them. The real key never leaves GitHub.
import { Timestamp } from 'firebase-admin/firestore';
import { db } from './lib.mjs';

const { TURN_KEY_ID: id, TURN_KEY_TOKEN: token } = process.env;
const HOURS = 24;

if (!id || !token) {
  console.log('::warning::Video calls are off: add the TURN_KEY_ID and TURN_KEY_TOKEN secrets (see README).');
} else {
  const response = await fetch(
    `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: HOURS * 3600 }),
    },
  );
  if (!response.ok) throw new Error(`Cloudflare answered ${response.status}. Check the two TURN secrets.`);
  const { iceServers } = await response.json();
  const servers = [iceServers].flat().map((server) => ({
    ...server,
    // Browsers block port 53, and waiting for it slows down every call.
    urls: [server.urls].flat().filter((url) => !url.includes(':53')),
  }));
  if (!servers.some((server) => server.username)) throw new Error('Cloudflare sent no relay password.');
  await db.doc('relay/current').set({
    iceServers: servers,
    expiresAt: Timestamp.fromMillis(Date.now() + HOURS * 3_600_000),
  });
  console.log('Relay passwords renewed.');
}
