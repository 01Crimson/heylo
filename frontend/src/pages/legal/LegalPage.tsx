import { useNavigate } from 'react-router';
import { Button } from '@/components/ui';
import { AuthLayout } from '@/layouts/AuthLayout';

interface Document {
  title: string;
  sections: [heading: string, text: string][];
}

export const terms: Document = {
  title: 'Terms of Service',
  sections: [
    ['Who can use Heylo', 'You must be 18 or older. One person, one account, with your real age.'],
    ['What you agree to', 'Follow the Community Guidelines, respect other people, and don’t record or share a call without everyone’s permission.'],
    ['Your account', 'Keep your password private. You can delete your account at any time in Settings.'],
    ['When we step in', 'We can suspend or ban accounts that break the rules. We show the reason, and you can appeal.'],
    ['No guarantees', 'Heylo is an early test version. It may stop working, change or lose data, and we don’t control what other people say or do.'],
  ],
};

export const privacy: Document = {
  title: 'Privacy Policy',
  sections: [
    ['What we store', 'Your email address, birth date, country, profile, settings and when you agreed to the terms. If you log in with Google, we get your email address from Google.'],
    ['What others see', 'Your name, username, age, photo, languages and the details you choose to show. Never your birth date, email address or exact location.'],
    ['Calls', 'Video, audio and call chat go between the two of you through a relay that hides your IP address. They are never recorded or saved. We keep who was in a call, when, and for how long, for 30 days.'],
    ['Posts', 'You choose whether a post is for everyone on Heylo or only for friends. Photos and videos are made smaller, and hidden details such as the location are removed. Moderators can open a post that was reported, and remove it.'],
    ['Comments, stories and snaps', 'Anyone who can see a post can read its comments. Stories are for your friends and disappear after 24 hours. A snap can be opened once, and is deleted when it is opened or after 24 hours. We can’t stop someone from taking a screenshot.'],
    ['Live videos', 'Only your friends can watch. The video goes through the same relay as calls, and is never recorded or saved.'],
    ['Search', 'People can find you by your name or username. You can turn this off under Privacy.'],
    ['Notifications', 'If you allow them in the Android app, we store an address for your phone and send notifications through Google and Cloudflare. They say who did something, never what a message says. Logging out removes the address.'],
    ['Messages', 'Private chats with friends are stored until one of you deletes their account. Our moderators cannot open them.'],
    ['Reports', 'If someone reports you after a call, they can choose to send us their copy of the last 20 chat messages. We delete reports 180 days after they are resolved.'],
    ['Where it is kept', 'Your information is stored with Google Firebase. The website’s code is published from GitHub, which holds no personal information.'],
    ['Deleting it', 'Deleting your account removes your profile, posts, stories, private details, friends and login straight away. Your messages and comments are removed within a day.'],
  ],
};

export const guidelines: Document = {
  title: 'Community Guidelines',
  sections: [
    ['Adults only', 'No one under 18. If you meet someone who seems younger, leave and report them.'],
    ['Keep it clean', 'No nudity or sexual content, in calls, live videos, messages, snaps, stories or posts. Only post photos you are allowed to share.'],
    ['Be kind', 'No harassment, threats, hate speech or bullying.'],
    ['Be real', 'No scams, spam, fake identities or prerecorded video.'],
    ['Respect privacy', 'Don’t record people or pressure them for personal details. Keep your own to yourself, too.'],
    ['Leave anytime', 'You never owe anyone a conversation.'],
  ],
};

export function LegalPage({ title, sections }: Document) {
  const navigate = useNavigate();
  return (
    <AuthLayout title={title} intro="Draft for the test version. Last updated 23 December 2026." wide>
      <div className="space-y-6">
        {sections.map(([heading, text]) => (
          <section key={heading}>
            <h2 className="text-headline">{heading}</h2>
            <p className="text-body mt-1 text-ink-2">{text}</p>
          </section>
        ))}
        <Button onClick={() => void navigate('/')}>Open Heylo</Button>
      </div>
    </AuthLayout>
  );
}
