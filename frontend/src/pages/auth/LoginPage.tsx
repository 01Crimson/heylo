import { useState } from 'react';
import { Link } from 'react-router';
import { Checkbox, Form, FormError } from '@/components/forms';
import { GoogleButton, OrDivider } from '@/components/forms/GoogleButton';
import { Button, TextField } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { AuthLayout } from '@/layouts/AuthLayout';
import { logIn } from '@/services/auth';
import { useSession } from '@/stores/session';

export default function LoginPage() {
  const notice = useSession((s) => s.notice);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const { pending, error, run } = useAction();

  return (
    <AuthLayout title="Welcome back">
      {notice && (
        <p role="status" className="mb-5 rounded-2xl bg-fill px-4 py-3">
          {notice}
        </p>
      )}
      <GoogleButton remember={remember} />
      <OrDivider />
      <Form onSubmit={() => void run(() => logIn(email.trim(), password, remember))}>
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
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <Checkbox checked={remember} onChange={(event) => setRemember(event.target.checked)}>
            Remember me
          </Checkbox>
          <Link to="/forgot" className="inline-flex min-h-11 items-center font-medium text-link">
            Forgot password?
          </Link>
        </div>
        <FormError>{error}</FormError>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          block
          loading={pending}
          disabled={!email || !password}
        >
          Log in
        </Button>
      </Form>
      <p className="mt-6 text-center text-ink-2">
        New to Heylo?{' '}
        <Link to="/signup" className="inline-flex min-h-11 items-center font-semibold text-link">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
