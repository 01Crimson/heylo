import { expect, test } from 'vitest';
import { toPublic, type ProfileDraft } from './profile';

const draft: ProfileDraft = {
  displayName: ' Ana ', username: 'ana', gender: 'female', country: 'PH', languages: ['English'],
  bio: '', interests: ['Anime'], personalities: [], purposes: [], style: '', photo: '',
};
const birth = new Date('2000-01-01T00:00:00Z');

test('hidden details never reach the public profile', () => {
  const hidden = toPublic(draft, birth, { country: false, gender: false, interests: false });
  expect(hidden).toMatchObject({ displayName: 'Ana', country: '', gender: '', interests: [] });
  expect(JSON.stringify(hidden)).not.toContain('2000-01-01');
});
