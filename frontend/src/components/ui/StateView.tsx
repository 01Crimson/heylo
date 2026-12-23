import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface StateViewProps {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}

/** Shared layout for empty, error and not-available states. */
export function StateView({ icon: Icon, title, children, action }: StateViewProps) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center py-14 text-center">
      <span className="glass mb-6 grid size-18 place-items-center rounded-full">
        <Icon size={28} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <h2 className="text-[1.375rem] font-bold tracking-[-0.02em]">{title}</h2>
      <p className="text-body mt-2 text-ink-2">{children}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
