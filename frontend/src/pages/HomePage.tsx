import { Settings } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { BrandLogo, BrandMark } from '@/components/brand/BrandMark';
import { Avatar } from '@/components/profile/Avatar';
import { IconButton } from '@/components/ui';
import { useSession } from '@/stores/session';

export default function HomePage() {
  const navigate = useNavigate();
  const profile = useSession((s) => s.profile);
  return (
    <>
      <header className="mb-8 flex items-center gap-3">
        <span className="flex-1">
          <BrandLogo />
        </span>
        <IconButton icon={Settings} label="Settings" onClick={() => void navigate('/settings')} />
        <Link to="/profile" aria-label="Your profile" className="rounded-full">
          <Avatar photo={profile?.photo ?? ''} name={profile?.displayName ?? ''} size={44} />
        </Link>
      </header>
      <section className="flex min-h-[60dvh] flex-col items-center justify-center text-center">
        <BrandMark size={112} animated />
        <h1 className="text-title mt-5">Hey, {profile?.displayName}</h1>
        <p className="text-body mt-3 max-w-sm text-ink-2">
          Your account and profile are ready. Matching and video calls are still being built.
        </p>
      </section>
    </>
  );
}
