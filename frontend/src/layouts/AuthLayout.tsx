import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/brand/BrandMark';

export function AuthLayout({ title, intro, children, wide }: { title: string; intro?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <main
      className={`mx-auto min-h-dvh w-full px-5 pt-[calc(var(--safe-t)+1.25rem)] pb-[calc(var(--safe-b)+2rem)] ${wide ? 'max-w-xl' : 'max-w-md'}`}
    >
      <BrandLogo />
      <h1 className="text-title mt-10">{title}</h1>
      {intro && <p className="text-body mt-2 text-ink-2">{intro}</p>}
      <div className="mt-7">{children}</div>
    </main>
  );
}
