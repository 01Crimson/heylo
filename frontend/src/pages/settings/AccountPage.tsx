import { useState, type ReactNode } from 'react';
import { Form, FormError } from '@/components/forms';
import { ActionRow, Button, ListGroup, Sheet, TextField, ValueRow } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { PageHeader } from '@/layouts/PageHeader';
import { changeEmail, changePassword, confirmIdentity, deleteLogin, logOut } from '@/services/auth';
import { disablePush } from '@/services/push';
import { deleteAccountData, endAllSessions } from '@/services/profile';
import { useSession } from '@/stores/session';

type Panel = 'password' | 'email' | 'devices' | 'delete';

export default function AccountPage() {
  const { uid, email, hasPassword, profile } = useSession();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [done, setDone] = useState('');
  const close = () => setPanel(null);
  const finish = (message: string) => {
    setDone(message);
    close();
  };

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Account" back="/settings" />
      {done && (
        <p role="status" className="mb-6 rounded-2xl bg-fill px-4 py-3">
          {done}
        </p>
      )}
      <div className="space-y-8">
        <ListGroup title="Login">
          <ValueRow label="Email" detail={email} value="Confirmed" />
          <ValueRow label="Login method" value={hasPassword ? 'Email and password' : 'Google'} />
          {hasPassword && <ActionRow label="Change email" onPress={() => setPanel('email')} />}
          {hasPassword && <ActionRow label="Change password" onPress={() => setPanel('password')} />}
        </ListGroup>
        <ListGroup title="Sessions">
          <ActionRow label="Log out" onPress={() => void logOut()} />
          <ActionRow label="Log out of all devices" onPress={() => setPanel('devices')} />
        </ListGroup>
        <ListGroup>
          <ActionRow label="Delete account" onPress={() => setPanel('delete')} />
        </ListGroup>
      </div>

      <Sheet open={panel === 'password'} onClose={close} title="Change password">
        <PanelForm
          fields={[
            { name: 'current', label: 'Current password', autoComplete: 'current-password' },
            { name: 'next', label: 'New password', autoComplete: 'new-password', minLength: 10 },
          ]}
          submit="Change password"
          onSubmit={async (values) => {
            await changePassword(values.current ?? '', values.next ?? '');
            finish('Your password was changed.');
          }}
        />
      </Sheet>
      <Sheet open={panel === 'email'} onClose={close} title="Change email">
        <PanelForm
          intro="We’ll send a link to the new address. Your email changes once you open it."
          fields={[
            { name: 'email', label: 'New email', type: 'email', autoComplete: 'email' },
            { name: 'current', label: 'Current password', autoComplete: 'current-password' },
          ]}
          submit="Send link"
          onSubmit={async (values) => {
            await changeEmail(values.current ?? '', (values.email ?? '').trim());
            finish('Check your new email address for the link.');
          }}
        />
      </Sheet>
      <Sheet open={panel === 'devices'} onClose={close} title="Log out of all devices?">
        <PanelForm
          intro="You’ll be logged out here too."
          fields={[]}
          submit="Log out everywhere"
          onSubmit={() => endAllSessions(uid)}
        />
      </Sheet>
      <Sheet open={panel === 'delete'} onClose={close} title="Delete your account?">
        <PanelForm
          intro="This removes your profile, private details and login right away. It can’t be undone."
          fields={
            hasPassword
              ? [{ name: 'current', label: 'Password', autoComplete: 'current-password' }]
              : []
          }
          submit="Delete my account"
          danger
          onSubmit={async (values) => {
            await confirmIdentity(values.current ?? '');
            await disablePush(uid).catch(() => {});
            if (profile) await deleteAccountData(uid, profile.username);
            await deleteLogin();
          }}
        />
      </Sheet>
    </div>
  );
}

interface PanelField {
  name: string;
  label: string;
  type?: string;
  autoComplete: string;
  minLength?: number;
}

interface PanelFormProps {
  intro?: ReactNode;
  fields: PanelField[];
  submit: string;
  danger?: boolean;
  onSubmit: (values: Record<string, string>) => Promise<void>;
}

function PanelForm({ intro, fields, submit, danger, onSubmit }: PanelFormProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const { pending, error, run } = useAction();
  const ready = fields.every((f) => (values[f.name]?.length ?? 0) >= (f.minLength ?? 1));
  return (
    <Form onSubmit={() => void run(() => onSubmit(values))}>
      {intro && <p className="text-body text-ink-2">{intro}</p>}
      {fields.map(({ name, minLength, ...field }) => (
        <TextField
          key={name}
          type="password"
          hint={minLength ? `At least ${minLength} characters.` : undefined}
          {...field}
          value={values[name] ?? ''}
          onChange={(event) => setValues({ ...values, [name]: event.target.value })}
        />
      ))}
      <FormError>{error}</FormError>
      <Button
        type="submit"
        size="lg"
        block
        variant={danger ? 'danger' : 'primary'}
        loading={pending}
        disabled={!ready}
      >
        {submit}
      </Button>
    </Form>
  );
}
