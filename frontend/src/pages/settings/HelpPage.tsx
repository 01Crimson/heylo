import { ListGroup } from '@/components/ui';
import { PageHeader } from '@/layouts/PageHeader';

const answers = [
  ['My camera doesn’t work', 'Allow the camera and microphone for this site in your browser’s settings, and close other apps that use them.'],
  ['Nobody is found', 'Choose fewer preferences, or switch from Strict to Smart or Random match.'],
  ['The call won’t connect', 'Some school and office networks block video calls. Try mobile data or another Wi-Fi.'],
  ['Someone behaved badly', 'Press More during the call, then Report. Right after a call you can report from the message at the top.'],
  ['Are calls recorded?', 'No. Video, audio and call chat are never saved. The other person could still record their own screen, so be careful what you share.'],
  ['How do I delete my account?', 'Settings, Login and security, Delete account.'],
] as const;

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Help" back="/settings" />
      <ListGroup>
        {answers.map(([question, answer]) => (
          <details key={question} className="group px-4 py-3.5">
            <summary className="cursor-pointer font-medium">{question}</summary>
            <p className="mt-2 text-ink-2">{answer}</p>
          </details>
        ))}
      </ListGroup>
      <p className="mt-6 px-4 text-ink-2">
        Found a bug?{' '}
        <a className="inline-flex min-h-11 items-center font-medium text-link underline" href="https://github.com/01Crimson/heylo/issues" target="_blank" rel="noreferrer">
          Report it on GitHub
        </a>
        . That page is public, so don’t include personal details.
      </p>
    </div>
  );
}
