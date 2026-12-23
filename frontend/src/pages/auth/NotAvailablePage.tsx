import { AuthLayout } from '@/layouts/AuthLayout';

export default function NotAvailablePage() {
  return (
    <AuthLayout
      title="You can’t join Heylo"
      intro="Heylo is only for people aged 18 and older. We haven’t kept the details you entered."
    >
      <p className="text-body text-ink-2">
        If someone online has made you feel unsafe, talk to an adult you trust.
      </p>
    </AuthLayout>
  );
}
