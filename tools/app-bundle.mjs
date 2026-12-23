// Puts the website into one file for the phone app, which downloads it to update itself.
// Run after the frontend is built. INIT_JSON holds the project's public Firebase settings.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const dist = resolve('frontend/dist');
const settings = process.env.INIT_JSON ?? '';
if (!JSON.parse(settings).apiKey) throw new Error('The Firebase settings are missing.');
const version = Number(execFileSync('git', ['log', '-1', '--format=%ct']).toString());
const { needsApk } = JSON.parse(readFileSync('frontend/app-release.json', 'utf8'));

rmSync(join(dist, 'app'), { recursive: true, force: true });
const copy = mkdtempSync(join(tmpdir(), 'heylo-'));
cpSync(dist, copy, { recursive: true });
mkdirSync(join(copy, '__/firebase'), { recursive: true });
writeFileSync(join(copy, '__/firebase/init.json'), settings);

mkdirSync(join(dist, 'app'));
const bundle = `heylo-${version}.zip`;
execFileSync('zip', ['-qr9', join(dist, 'app', bundle), '.'], { cwd: copy });
rmSync(copy, { recursive: true });
const checksum = createHash('sha256').update(readFileSync(join(dist, 'app', bundle))).digest('hex');
writeFileSync(join(dist, 'app/latest.json'), JSON.stringify({ version, needsApk, bundle, checksum }));
console.log(`App update ${version}, for APK ${needsApk} and newer`);
