// Publishes firestore.rules, so they never have to be pasted by hand.
import { readFileSync } from 'node:fs';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getSecurityRules } from 'firebase-admin/security-rules';

initializeApp({ credential: applicationDefault(), projectId: process.env.PROJECT_ID });
const source = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
const ruleset = await getSecurityRules().releaseFirestoreRulesetFromSource(source);
console.log(`Published Firestore rules: ${ruleset.name}`);
