import { cx } from '@/utils/cx';

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cx('block animate-pulse rounded-full bg-fill', className)} />;
}
