import type { ComponentProps } from 'react';
import { SelectField, TagPicker } from '@/components/forms';
import { SegmentedControl, TextField } from '@/components/ui';
import { COUNTRIES, GENDERS, INTERESTS, LANGUAGES, PERSONALITIES, PURPOSES, STYLES } from '@/data/options';
import type { ProfileDraft } from '@/services/profile';
import { PhotoPicker } from './PhotoPicker';

export type DraftForm = Omit<ProfileDraft, 'gender'> & { gender: ProfileDraft['gender'] | '' };

interface FieldsProps {
  draft: DraftForm;
  change: (change: Partial<DraftForm>) => void;
}

export const usernameProblem = (name: string) =>
  /^[a-z0-9_]{3,20}$/.test(name)
    ? undefined
    : 'Use 3 to 20 lowercase letters, numbers or underscores.';

export const isComplete = (draft: DraftForm): draft is ProfileDraft =>
  draft.displayName.trim().length > 0 &&
  !usernameProblem(draft.username) &&
  draft.gender !== '' &&
  draft.country !== '' &&
  draft.languages.length > 0;

export function IdentityFields({ draft, change, onPicture }: FieldsProps & Pick<ComponentProps<typeof PhotoPicker>, 'onPicture'>) {
  return (
    <>
      <PhotoPicker
        photo={draft.photo}
        name={draft.displayName}
        onChange={(photo) => change({ photo })}
        {...(onPicture ? { onPicture } : {})}
      />
      <TextField
        label="Display name"
        autoComplete="nickname"
        maxLength={30}
        value={draft.displayName}
        onChange={(event) => change({ displayName: event.target.value })}
      />
      <TextField
        label="Username"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        maxLength={20}
        hint="Friends can find you by this."
        error={draft.username ? usernameProblem(draft.username) : undefined}
        value={draft.username}
        onChange={(event) => change({ username: event.target.value.toLowerCase() })}
      />
      <SelectField
        label="Gender"
        placeholder="Choose"
        options={GENDERS}
        value={draft.gender}
        onChange={(gender) => change({ gender: gender as DraftForm['gender'] })}
      />
      <SelectField
        label="Country"
        placeholder="Choose"
        autoComplete="country"
        options={COUNTRIES}
        value={draft.country}
        onChange={(country) => change({ country })}
      />
    </>
  );
}

export function LanguageField({ draft, change }: FieldsProps) {
  return (
    <TagPicker
      label="Languages you speak"
      options={LANGUAGES}
      selected={draft.languages}
      onChange={(languages) => change({ languages })}
      max={8}
      searchable
    />
  );
}

export function AboutFields({ draft, change }: FieldsProps) {
  return (
    <div className="space-y-9">
      <div>
        <label htmlFor="bio" className="mb-1.5 block text-[0.875rem] font-medium text-ink-2">
          Bio
        </label>
        <textarea
          id="bio"
          rows={3}
          maxLength={200}
          value={draft.bio}
          onChange={(event) => change({ bio: event.target.value })}
          className="w-full resize-none rounded-2xl border border-line bg-fill px-4 py-3 text-base text-ink"
        />
        <p className="text-note text-right text-ink-3">{draft.bio.length} / 200</p>
      </div>
      <TagPicker
        label="Interests"
        options={INTERESTS}
        selected={draft.interests}
        onChange={(interests) => change({ interests })}
        max={12}
        custom
      />
      <TagPicker
        label="Personality"
        options={PERSONALITIES}
        selected={draft.personalities}
        onChange={(personalities) => change({ personalities })}
        max={5}
      />
      <TagPicker
        label="Why you’re here"
        options={PURPOSES}
        selected={draft.purposes}
        onChange={(purposes) => change({ purposes })}
        max={7}
      />
      <div>
        <p className="text-headline mb-3">Conversation style</p>
        <SegmentedControl
          label="Conversation style"
          value={draft.style || 'balanced'}
          options={STYLES.map((s) => ({ value: s.value, label: { listener: 'Listener', balanced: 'Balanced', talker: 'Talker' }[s.value] }))}
          onChange={(style) => change({ style })}
        />
      </div>
    </div>
  );
}
