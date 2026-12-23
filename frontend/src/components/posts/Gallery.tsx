import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Spinner } from '@/components/ui';
import { loadVideo } from '@/services/posts';
import type { Post } from '@/types/post';
import { cx } from '@/utils/cx';
import { Still } from './Still';

/** The photos and videos of a post. Swipe sideways, or use the arrows with a mouse. */
export function Gallery({ post, className }: { post: Post; className?: string }) {
  const strip = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const count = post.media.length;
  if (count === 0) return null;
  // The first one decides the shape, so the post does not jump while swiping.
  const ratio = Math.max(0.75, post.media[0]?.ratio ?? 1);
  const go = (to: number) =>
    strip.current?.scrollTo({ left: to * strip.current.clientWidth, behavior: 'smooth' });

  return (
    <div className={cx('group relative overflow-clip rounded-3xl', className)} role="group" aria-label={count > 1 ? `${count} photos and videos` : undefined}>
      <ul
        ref={strip}
        onScroll={({ currentTarget: s }) => setIndex(Math.round(s.scrollLeft / Math.max(1, s.clientWidth)))}
        style={{ aspectRatio: ratio }}
        className="flex w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {post.media.map((item, i) => (
          <li key={i} className="relative h-full w-full shrink-0 snap-center snap-always">
            {item.kind === 'photo' ? <Still post={post} name={i} /> : <Clip post={post} index={i} active={i === index} />}
          </li>
        ))}
      </ul>
      {count > 1 && (
        <>
          <span className="absolute top-3 right-3 rounded-full bg-black/65 px-2.5 py-1 text-[0.8125rem] font-semibold text-white tabular-nums">
            {index + 1}/{count}
          </span>
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5" aria-hidden="true">
            {post.media.map((_, i) => (
              <span key={i} className={cx('h-1.5 rounded-full bg-white shadow transition-all', i === index ? 'w-4' : 'w-1.5 opacity-55')} />
            ))}
          </div>
          {index > 0 && <Arrow side="left" onClick={() => go(index - 1)} />}
          {index < count - 1 && <Arrow side="right" onClick={() => go(index + 1)} />}
        </>
      )}
    </div>
  );
}

function Arrow({ side, onClick }: { side: 'left' | 'right'; onClick: () => void }) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={side === 'left' ? 'Previous' : 'Next'}
      onClick={onClick}
      className={cx(
        'absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100',
        side === 'left' ? 'left-2' : 'right-2',
      )}
    >
      <Icon size={22} aria-hidden="true" />
    </button>
  );
}

/** A still picture until someone presses play: videos use the most data by far. */
function Clip({ post, index, active }: { post: Post; index: number; active: boolean }) {
  const player = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'still' | 'loading' | 'failed'>('still');
  const [source, setSource] = useState('');

  useEffect(() => () => void (source && URL.revokeObjectURL(source)), [source]);
  // Swiping on, or scrolling past, stops the sound.
  useEffect(() => {
    if (!active) player.current?.pause();
  }, [active]);
  useEffect(() => {
    const element = player.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) element.pause();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [source]);

  const play = async () => {
    setState('loading');
    try {
      setSource(URL.createObjectURL(await loadVideo(post, index)));
      setState('still');
    } catch {
      setState('failed');
    }
  };

  if (source) {
    return (
      <video
        ref={player}
        src={source}
        controls
        autoPlay
        loop
        playsInline
        aria-label="Video"
        onError={() => {
          setSource('');
          setState('failed');
        }}
        className="size-full bg-black object-contain"
      />
    );
  }
  return (
    <>
      <Still post={post} name={index} />
      <button type="button" aria-label="Play video" onClick={() => void play()} disabled={state === 'loading'} className="absolute inset-0 grid place-items-center">
        <span className="grid size-16 place-items-center rounded-full bg-black/60 text-white">
          {state === 'loading' ? <Spinner className="size-7" /> : <Play size={28} fill="currentColor" className="ml-1" aria-hidden="true" />}
        </span>
      </button>
      {state === 'failed' && (
        <p role="alert" className="absolute inset-x-4 bottom-8 rounded-2xl bg-black/75 px-4 py-2 text-center text-white">
          This video can’t be played here.
        </p>
      )}
    </>
  );
}
