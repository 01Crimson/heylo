import { Settings } from 'lucide-react';
import { useNavigate } from 'react-router';
import { BrandLogo, BrandMark } from '@/components/brand/BrandMark';
import { ServiceStatus } from '@/components/system/ServiceStatus';
import { IconButton } from '@/components/ui';

export default function HomePage() {
  const navigate = useNavigate();
  return (
    <>
      <header className="mb-8 flex items-center justify-between">
        <BrandLogo />
        <IconButton icon={Settings} label="Settings" onClick={() => void navigate('/settings')} />
      </header>
      <div className="grid items-center gap-10 md:min-h-[70dvh] md:grid-cols-2">
        <section className="flex flex-col items-center text-center md:items-start md:text-left">
          <BrandMark size={112} animated />
          <h1 className="text-title mt-5">The foundation is ready</h1>
          <p className="text-body mt-3 max-w-sm text-ink-2">
            Your camera preview and match preferences arrive here in Phase 4. Matching follows in
            Phase 5, and video calls in Phase 6.
          </p>
        </section>
        <ServiceStatus />
      </div>
    </>
  );
}
