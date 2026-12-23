import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useResolvedAppearance } from '@/hooks/useApplyAppearance';
import { cx } from '@/utils/cx';
import { createLensMap, supportsLens } from '@/utils/lens';

interface LensSurfaceProps {
  children: ReactNode;
  className?: string;
  /** How far in from the edge the glass bends, in pixels. */
  rim?: number;
  /** How strongly it bends, in pixels. */
  strength?: number;
}

/**
 * Glass that refracts at its edges. It costs more than a plain `glass` class, so keep
 * it for the few surfaces that float over moving content. Falls back to plain glass.
 */
export function LensSurface({ children, className, rim = 18, strength = 46 }: LensSurfaceProps) {
  const id = `lens-${useId().replace(/[^\w-]/g, '')}`;
  const ref = useRef<HTMLDivElement>(null);
  const [lens, setLens] = useState<{ width: number; height: number; map: string } | null>(null);
  const active = useResolvedAppearance().glass === 'full' && supportsLens();

  useLayoutEffect(() => {
    const element = ref.current;
    if (!active || !element) return;
    const build = () => {
      const width = Math.round(element.offsetWidth);
      const height = Math.round(element.offsetHeight);
      if (!width || !height) return;
      const radius = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
      const map = createLensMap(width, height, radius, rim);
      setLens(map ? { width, height, map } : null);
    };
    const observer = new ResizeObserver(build);
    observer.observe(element);
    return () => observer.disconnect();
  }, [active, rim]);

  const showLens = active && lens !== null;
  return (
    <div
      ref={ref}
      className={cx('glass', className)}
      style={
        showLens
          ? ({ '--glass-lens': `url(#${id})`, '--glass-blur': '5px' } as CSSProperties)
          : undefined
      }
    >
      {showLens && (
        <svg width="0" height="0" className="absolute" aria-hidden="true">
          <filter
            id={id}
            x="0"
            y="0"
            width={lens.width}
            height={lens.height}
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feImage
              href={lens.map}
              x="0"
              y="0"
              width={lens.width}
              height={lens.height}
              preserveAspectRatio="none"
              result="map"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="map"
              scale={strength}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </svg>
      )}
      {children}
    </div>
  );
}
