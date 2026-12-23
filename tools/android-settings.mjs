// Registers the Android test app in Firebase, once, and downloads its settings for this build.
// Google login only accepts apps signed with a known key, so the key's fingerprint is added too.
import { mkdirSync, writeFileSync } from 'node:fs';
import { applicationDefault } from 'firebase-admin/app';

const PACKAGE = 'app.heylo.mobile.test';
const SHA1 = '90d16dd55b8f24fa3945933d27649feba35d9322';
const { PROJECT_ID: project } = process.env;
const { access_token: token } = await applicationDefault().getAccessToken();

async function call(path, options = {}) {
  const response = await fetch(`https://firebase.googleapis.com/v1beta1/${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`Firebase: ${data.error?.message ?? response.status}`);
  return data;
}
const find = async () =>
  (await call(`projects/${project}/androidApps?pageSize=100`)).apps?.find((a) => a.packageName === PACKAGE);

let app = await find();
if (!app) {
  await call(`projects/${project}/androidApps`, {
    method: 'POST',
    body: JSON.stringify({ packageName: PACKAGE, displayName: 'Heylo Android (test)' }),
  });
  for (let i = 0; i < 20 && !app; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    app = await find();
  }
  if (!app) throw new Error('Firebase did not finish registering the app.');
  console.log('Registered the Android app in Firebase.');
}
const { certificates = [] } = await call(`${app.name}/sha`);
if (!certificates.some((c) => c.shaHash?.toLowerCase() === SHA1)) {
  await call(`${app.name}/sha`, { method: 'POST', body: JSON.stringify({ shaHash: SHA1, certType: 'SHA_1' }) });
  console.log('Added the signing fingerprint.');
}
const { configFileContents } = await call(`${app.name}/config`);
const text = Buffer.from(configFileContents, 'base64').toString();
mkdirSync('frontend/android/app', { recursive: true });
writeFileSync('frontend/android/app/google-services.json', text);
const web = JSON.parse(text).client[0].oauth_client?.some((c) => c.client_type === 3);
console.log(web ? 'Google login is ready.' : '::warning::Turn on Google in Firebase Authentication to use it in the app.');
