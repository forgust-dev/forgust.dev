'use client';
import { ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';

/** Shown once the page has scrolled this far, in pixels. */
const SHOW_FROM = 600;

/** A button in the corner of every page, back to its top. */
export function BackToTop() {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const onScroll = () => setShown(window.scrollY > SHOW_FROM);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <button
      type="button"
      aria-label="Back to top"
      title="Back to top"
      // out of reach while hidden, for the keyboard and for screen readers, even if it was just pressed
      inert={!shown}
      // smooth or not: the `scroll-behavior` of app/global.css decides
      onClick={() => window.scrollTo({ top: 0 })}
      className={cn(
        'fixed right-4 bottom-4 z-30 flex size-10 items-center justify-center rounded-full border border-fd-border bg-fd-card text-fd-muted-foreground shadow-lg transition hover:text-fd-foreground sm:right-6 sm:bottom-6',
        shown ? 'opacity-100' : 'pointer-events-none translate-y-2 opacity-0',
      )}
    >
      <ArrowUp className="size-4" aria-hidden />
    </button>
  );
}
