import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { IconButton } from '@/components/ui';

/** `back` is a fixed route, so it also works when the page was opened directly. */
export function PageHeader({ title, back, action }: { title: string; back?: string; action?: ReactNode }) {
  const navigate = useNavigate();
  return (
    <header className="mb-4 flex min-h-11 items-center gap-3">
      {back && <IconButton icon={ChevronLeft} label="Back" onClick={() => void navigate(back)} />}
      <h1 className="text-title flex-1">{title}</h1>
      {action}
    </header>
  );
}
