import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { Form, FormError } from '@/components/forms';
import { GoogleButton, OrDivider } from '@/components/forms/GoogleButton';
import { Button, TextField } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { AuthLayout } from '@/layouts/AuthLayout';
import { signUp } from '@/services/auth';
import { failedAgeCheck } from '@/utils/underage';

export default function SignupPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const { pending, error, run } = useAction();
  if (failedAgeCheck()) return <Navigate to="/not-available" replace />;

  const tooShort = password.length > 0 && password.length < 10;
  const different = confirm.length > 0 && confirm !== password;

  return (
    <AuthLayout title="Create your account" intro="Heylo is for adults. You’ll set up your profile next.">
      <GoogleButton />
      <OrDivider />
      <Form onSubmit={() => void run(() => signUp(email.trim(), password))}>
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 10 characters. A few unrelated words work well."
          error={tooShort ? 'Use at least 10 characters.' : undefined}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <TextField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          error={different ? 'The passwords don’t match.' : undefined}
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
        <FormError>{error}</FormError>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          block
          loading={pending}
          disabled={!email || password.length < 10 || confirm !== password}
        >
          Create account
        </Button>
      </Form>
      <p className="mt-6 text-center text-ink-2">
        Already have an account?{' '}
        <Link to="/login" className="inline-flex min-h-11 items-center font-semibold text-link">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
