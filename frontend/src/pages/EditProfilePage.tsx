import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Form, FormError } from '@/components/forms';
import {
  AboutFields,
  IdentityFields,
  isComplete,
  LanguageField,
  type DraftForm,
} from '@/components/profile/fields';
import { Button, ListGroup, SwitchRow } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { PageHeader } from '@/layouts/PageHeader';
import { saveProfile } from '@/services/profile';
import { useSession } from '@/stores/session';

export default function EditProfilePage() {
  const navigate = useNavigate();
  const { uid, account, profile } = useSession();
  const { pending, error, run } = useAction();
  const [draft, setDraft] = useState<DraftForm | null>(
    profile &&
      account && {
        ...profile,
        country: account.country,
        gender: account.gender,
        interests: account.interests,
      },
  );
  const [visibility, setVisibility] = useState(account?.visibility);
  if (!draft || !profile || !account || !visibility) return null;

  const change = (next: Partial<DraftForm>) => setDraft({ ...draft, ...next });
  const save = async () => {
    if (!isComplete(draft)) return;
    await saveProfile(uid, profile.username, account, draft, visibility);
    void navigate('/profile');
  };

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Edit profile" back="/profile" />
      <Form onSubmit={() => void run(save)}>
        <IdentityFields draft={draft} change={change} />
        <div className="space-y-9 pt-4">
          <LanguageField draft={draft} change={change} />
          <AboutFields draft={draft} change={change} />
          <ListGroup title="Show on my profile" note="Hidden details are never sent to other people.">
            <SwitchRow
              label="Country"
              checked={visibility.country}
              onChange={(country) => setVisibility({ ...visibility, country })}
            />
            <SwitchRow
              label="Gender"
              checked={visibility.gender}
              onChange={(gender) => setVisibility({ ...visibility, gender })}
            />
            <SwitchRow
              label="Interests"
              checked={visibility.interests}
              onChange={(interests) => setVisibility({ ...visibility, interests })}
            />
          </ListGroup>
          <FormError>{error}</FormError>
          <Button type="submit" variant="primary" size="lg" block loading={pending} disabled={!isComplete(draft)}>
            Save
          </Button>
        </div>
      </Form>
    </div>
  );
}
