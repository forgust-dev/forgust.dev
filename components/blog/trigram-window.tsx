'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/** Steps the window rests on the last trigram before it starts again. */
const PAUSE = 3;

/**
 * A window of three characters sliding over `text`, each trigram it frames joining the list under it.
 * It starts once it is scrolled to, from the first trigram. For who asked for less motion, without
 * scripts, or for text too short to have a trigram, the list is simply whole and nothing moves.
 */
export function TrigramWindow({ text, interval = 750 }: { text: string; interval?: number }) {
  const chars = [...text];
  const grams = chars.slice(0, -2).map((_, i) => chars.slice(i, i + 3).join(''));
  // `null`: not animated, everything shown
  const [step, setStep] = useState<number | null>(null);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || grams.length === 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setStep(0);
        timer = setInterval(() => setStep((s) => ((s ?? 0) + 1) % (grams.length + PAUSE)), interval);
      },
      // well inside the window, so the start is seen
      { rootMargin: '0px 0px -25% 0px' },
    );
    observer.observe(element);

    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, [grams.length, interval]);

  const at = step === null ? null : Math.min(step, grams.length - 1);
  const shown = step === null ? grams.length : Math.min(step + 1, grams.length);

  return (
    <figure ref={ref} className="not-prose my-8 overflow-hidden rounded-xl border border-fd-border bg-fd-card">
      <div className="flex justify-center px-4 pt-8 pb-6">
        <div className="relative flex font-mono text-xl sm:text-2xl">
          {at !== null && (
            <span
              aria-hidden
              className="absolute inset-y-0 rounded-md border-2 border-brand bg-brand-soft transition-transform duration-300 ease-out"
              style={{ width: '3em', transform: `translateX(${at * 1}em)` }}
            />
          )}
          {chars.map((char, i) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: a character may repeat
              key={i}
              className={cn(
                'relative flex h-[1.6em] w-[1em] items-center justify-center',
                at !== null && i >= at && i < at + 3 ? 'font-semibold text-brand-ink' : 'text-fd-foreground',
              )}
            >
              {char === ' ' ? '·' : char}
            </span>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-2 border-t border-fd-border bg-fd-muted/50 px-4 py-4">
        {grams.map((gram, i) => (
          <code
            // biome-ignore lint/suspicious/noArrayIndexKey: a trigram may repeat
            key={i}
            className={cn(
              'rounded-md border px-2 py-1 font-mono text-sm transition-all duration-300',
              i < shown ? 'border-brand/40 bg-fd-card text-fd-foreground' : 'border-transparent opacity-0',
              i === at && 'border-brand bg-brand-soft text-brand-ink',
            )}
          >
            {gram.replaceAll(' ', '·')}
          </code>
        ))}
      </div>
      <figcaption className="px-4 py-3 text-center text-xs text-fd-muted-foreground">
        Every run of three characters is a trigram. The index keeps the set of them for each file.
      </figcaption>
    </figure>
  );
}
