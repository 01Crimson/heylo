import { cx } from '@/utils/cx';

interface AvatarProps {
  photo: string;
  name: string;
  size?: number;
  className?: string;
}

export function Avatar({ photo, name, size = 48, className }: AvatarProps) {
  const style = { width: size, height: size };
  // Only pictures stored inside the profile are ever loaded, never a web address.
  if (photo.startsWith('data:image/')) {
    return (
      <img
        src={photo}
        alt=""
        style={style}
        className={cx('shrink-0 rounded-full object-cover', className)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ ...style, fontSize: size * 0.42 }}
      className={cx('cta grid shrink-0 place-items-center rounded-full font-bold', className)}
    >
      {[...name.trim()][0]?.toUpperCase() ?? '?'}
    </span>
  );
}
