'use client';
import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react';

/**
 * A block that rises into place when it is scrolled to (`[data-reveal]` in app/global.css). It is
 * hidden only once the page runs, and only if it is still under the window: without scripts, or for
 * who asked for less motion, it is simply there.
 */
export function Reveal({
  className,
  delay = 0,
  children,
}: {
  className?: string;
  /** Milliseconds after the block before it: for blocks side by side. */
  delay?: number;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (element.getBoundingClientRect().top < window.innerHeight) return;
    element.dataset.reveal = 'hidden';
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        element.dataset.reveal = 'shown';
        observer.disconnect();
      },
      // a little of it in the window first
      { rootMargin: '0px 0px -8% 0px' },
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      style={delay ? ({ '--reveal-delay': `${delay}ms` } as CSSProperties) : undefined}
    >
      {children}
    </div>
  );
}
