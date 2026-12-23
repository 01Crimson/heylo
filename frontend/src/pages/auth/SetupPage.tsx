import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Checkbox, Form, FormError } from '@/components/forms';
import {
  AboutFields,
  IdentityFields,
  isComplete,
  LanguageField,
  type DraftForm,
} from '@/components/profile/fields';
import { Button, TextField } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { AuthLayout } from '@/layouts/AuthLayout';
import { deleteLogin, logOut } from '@/services/auth';
import { createAccount } from '@/services/profile';
import { useSession } from '@/stores/session';
import { ageOn, MINIMUM_AGE, parseBirthDate } from '@/utils/age';
import { rememberUnderage } from '@/utils/underage';

const blank: DraftForm = {
  displayName: '', username: '', gender: '', country: '', languages: [], bio: '', interests: [],
  personalities: [], purposes: [], style: 'balanced', photo: '',
};

/** The birth date comes first and alone, with no hint about which answer lets you in. */
export default function SetupPage() {
  const navigate = useNavigate();
  const uid = useSession((s) => s.uid);
  const [step, setStep] = useState(0);
  const [birthText, setBirthText] = useState('');
  const [draft, setDraft] = useState(blank);
  const [agreed, setAgreed] = useState(false);
  const { pending, error, setError, run } = useAction();
  const change = (next: Partial<DraftForm>) => setDraft((current) => ({ ...current, ...next }));
  const birthDate = parseBirthDate(birthText);
  const go = (next: number) => {
    setStep(next);
    window.scrollTo(0, 0);
  };

  const checkAge = async () => {
    if (!birthDate) return setError('Enter your full date of birth.');
    if (ageOn(birthDate) >= MINIMUM_AGE) return go(1);
    rememberUnderage();
    void navigate('/not-available', { replace: true });
    // Keep nothing about someone who is too young.
    await deleteLogin().catch(logOut);
  };

  if (step === 0) {
    return (
      <AuthLayout
        title="When were you born?"
        intro="Your birth date stays private. Other people only see your age, and it can’t be changed later."
      >
        <Form onSubmit={() => void run(checkAge)}>
          <TextField
            label="Date of birth"
            type="date"
            autoComplete="bday"
            value={birthText}
            onChange={(event) => setBirthText(event.target.value)}
          />
          <FormError>{error}</FormError>
          <Button type="submit" variant="primary" size="lg" block loading={pending} disabled={!birthText}>
            Continue
          </Button>
          <Button variant="plain" block onClick={() => void logOut()}>
            Use a different account
          </Button>
        </Form>
      </AuthLayout>
    );
  }

  if (step === 1) {
    return (
      <AuthLayout title="Introduce yourself" intro="This is what people see when you meet." wide>
        <Form onSubmit={() => isComplete(draft) && go(2)}>
          <IdentityFields draft={draft} change={change} />
          <div className="pt-3">
            <LanguageField draft={draft} change={change} />
          </div>
          <div className="pt-4">
            <Button type="submit" variant="primary" size="lg" block disabled={!isComplete(draft)}>
              Continue
            </Button>
          </div>
        </Form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="What are you into?"
      intro="This helps us find people you’ll click with. You can change it anytime."
      wide
    >
      <Form
        onSubmit={() =>
          void run(async () => {
            if (birthDate && isComplete(draft)) await createAccount(uid, birthDate, draft);
          })
        }
      >
        <AboutFields draft={draft} change={change} />
        <Checkbox checked={agreed} onChange={(event) => setAgreed(event.target.checked)}>
          I’m 18 or older and agree to the{' '}
          <Link to="/terms" target="_blank" className="font-medium text-link underline">
            Terms
          </Link>
          ,{' '}
          <Link to="/privacy" target="_blank" className="font-medium text-link underline">
            Privacy Policy
          </Link>{' '}
          and{' '}
          <Link to="/guidelines" target="_blank" className="font-medium text-link underline">
            Community Guidelines
          </Link>
          .
        </Checkbox>
        <FormError>{error}</FormError>
        <Button type="submit" variant="primary" size="lg" block loading={pending} disabled={!agreed}>
          Finish
        </Button>
        <Button variant="plain" block onClick={() => go(1)}>
          Back
        </Button>
      </Form>
    </AuthLayout>
  );
}
