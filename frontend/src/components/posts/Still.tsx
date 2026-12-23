import { ImageOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { stillPicture } from '@/services/posts';
import type { Post } from '@/types/post';
import { cx } from '@/utils/cx';

/** A picture of a post, fetched just before it scrolls into view. */
export function Still({ post, name, className }: { post: Post; name: number | 'thumb'; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [source, setSource] = useState('');
  const [failed, setFailed] = useState(false);
  const { id, author, audience } = post;

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    let current = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        stillPicture({ id, author, audience }, name)
          .then((data) => current && setSource(data))
          .catch(() => current && setFailed(true));
      },
      { rootMargin: '400px 200px' },
    );
    observer.observe(element);
    return () => {
      current = false;
      observer.disconnect();
    };
  }, [id, author, audience, name]);

  return (
    <div ref={box} className={cx('grid size-full place-items-center bg-fill', className)}>
      {source ? (
        <img src={source} alt={post.text ? `Photo: ${post.text.slice(0, 80)}` : 'Photo'} draggable={false} className="size-full object-cover" />
      ) : failed ? (
        <ImageOff size={24} className="text-ink-3" aria-label="This photo couldn’t be loaded" />
      ) : (
        <span className="size-full animate-pulse bg-fill" />
      )}
    </div>
  );
}
