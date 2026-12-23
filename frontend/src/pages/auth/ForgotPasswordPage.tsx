import { useState } from 'react';
import { Link } from 'react-router';
import { Form, FormError } from '@/components/forms';
import { Button, TextField } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { AuthLayout } from '@/layouts/AuthLayout';
import { sendPasswordReset } from '@/services/auth';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const { pending, error, run } = useAction();
  const address = email.trim();

  return (
    <AuthLayout
      title={sentTo ? 'Check your email' : 'Reset your password'}
      intro={
        sentTo
          ? `If ${sentTo} has an account, a reset link is on its way. Look in your spam folder too.`
          : 'We’ll email you a link to choose a new one.'
      }
    >
      {!sentTo && (
        <Form
          onSubmit={() =>
            void run(async () => {
              await sendPasswordReset(address);
              setSentTo(address);
            })
          }
        >
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <FormError>{error}</FormError>
          <Button type="submit" variant="primary" size="lg" block loading={pending} disabled={!address}>
            Send link
          </Button>
        </Form>
      )}
      <p className="mt-6 text-center">
        <Link to="/login" className="inline-flex min-h-11 items-center font-semibold text-link">
          Back to login
        </Link>
      </p>
    </AuthLayout>
  );
}
