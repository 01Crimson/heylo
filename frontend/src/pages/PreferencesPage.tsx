import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { FormError, TagPicker } from '@/components/forms';
import { AgeRange, Button, Chip, ListGroup, Skeleton, SwitchRow } from '@/components/ui';
import { COUNTRIES, GENDERS, INTERESTS, LANGUAGES, PERSONALITIES, PURPOSES } from '@/data/options';
import { useAction } from '@/hooks/useAction';
import { PageHeader } from '@/layouts/PageHeader';
import { describe } from '@/matching/describe';
import { defaultPreferences } from '@/matching/score';
import { loadPreferences, savePreferences } from '@/services/matching';
import { useSession } from '@/stores/session';
import type { MatchMode, Preferences } from '@/types/social';
import { cx } from '@/utils/cx';

const modes: { value: MatchMode; title: string; text: string }[] = [
  { value: 'smart', title: 'Smart match', text: 'Looks for people you have the most in common with first.' },
  { value: 'random', title: 'Random match', text: 'The fastest. Anyone who fits your gender, age and country.' },
  { value: 'strict', title: 'Strict match', text: 'Only people who match every choice below. This can take a while.' },
];

export default function PreferencesPage() {
  const navigate = useNavigate();
  const uid = useSession((s) => s.uid);
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const { pending, error, run } = useAction();
  useEffect(() => {
    void run(async () => setPrefs(await loadPreferences(uid)));
  }, [uid, run]);

  const change = (next: Partial<Preferences>) => prefs && setPrefs({ ...prefs, ...next });
  const strict = prefs?.mode === 'strict';
  const need = strict ? 'Required.' : 'Preferred, not required.';

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Who you’ll meet" back="/home" />
      {!prefs ? (
        error ? <FormError>{error}</FormError> : <Skeleton className="h-40 rounded-3xl!" />
      ) : (
        <div className="space-y-9">
          <div role="radiogroup" aria-label="Matching mode" className="space-y-2.5">
            {modes.map((mode) => (
              <button
                key={mode.value}
                type="button"
                role="radio"
                aria-checked={prefs.mode === mode.value}
                onClick={() => change({ mode: mode.value })}
                className={cx('flex w-full items-center gap-4 rounded-3xl p-4 text-left', prefs.mode === mode.value ? 'cta' : 'glass')}
              >
                <span aria-hidden="true" className={cx('size-5 shrink-0 rounded-full border-2', prefs.mode === mode.value ? 'border-white bg-white shadow-[inset_0_0_0_4px_var(--cta-from)]' : 'border-ink-3')} />
                <span>
                  <span className="text-headline block">{mode.title}</span>
                  <span className={cx('text-note', prefs.mode === mode.value ? 'text-white' : 'text-ink-2')}>{mode.text}</span>
                </span>
              </button>
            ))}
          </div>
          <TagPicker label="Gender" hint="Always required. Choose none for everyone." options={GENDERS} selected={prefs.genders} onChange={(genders) => change({ genders })} max={3} />
          <AgeRange min={prefs.minAge} max={prefs.maxAge} onChange={(minAge, maxAge) => change({ minAge, maxAge })} />
          <div className="space-y-5">
            <ListGroup>
              <SwitchRow label="Only my country" checked={prefs.sameCountry} onChange={(sameCountry) => change({ sameCountry, countries: [] })} />
            </ListGroup>
            {!prefs.sameCountry && (
              <TagPicker label="Countries" hint="Always required. Choose none for worldwide." options={COUNTRIES} selected={prefs.countries} onChange={(countries) => change({ countries })} max={40} searchable />
            )}
          </div>
          <TagPicker label="Languages" hint={need} options={LANGUAGES} selected={prefs.languages} onChange={(languages) => change({ languages })} max={12} searchable />
          <TagPicker label="Interests" hint={need} options={INTERESTS} selected={prefs.interests} onChange={(interests) => change({ interests })} max={12} custom />
          <TagPicker label="Personality" hint={need} options={PERSONALITIES} selected={prefs.personalities} onChange={(personalities) => change({ personalities })} max={12} />
          <TagPicker label="Here to" hint={need} options={PURPOSES} selected={prefs.purposes} onChange={(purposes) => change({ purposes })} max={7} />
          <p className="text-note text-ink-3">
            People who hide their gender or country only meet people who chose everyone or worldwide.
          </p>
          <section className="glass rounded-3xl p-5">
            <h2 className="text-headline mb-3">Summary</h2>
            <div className="flex flex-wrap gap-2">
              {describe(prefs).map((item) => <Chip key={item}>{item}</Chip>)}
            </div>
          </section>
          <FormError>{error}</FormError>
          <div className="flex gap-3">
            <Button size="lg" onClick={() => setPrefs(defaultPreferences)}>
              Reset
            </Button>
            <Button
              variant="primary"
              size="lg"
              className="flex-1"
              loading={pending}
              onClick={() => void run(async () => {
                await savePreferences(uid, prefs);
                void navigate('/home');
              })}
            >
              Save
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
