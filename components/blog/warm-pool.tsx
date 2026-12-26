'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/** Each moment of the example: which containers are being made, wait, and run a job. */
const moments: { making: number[]; waiting: number[]; running: number[]; says: string }[] = [
  { making: [], waiting: [1, 2], running: [], says: 'two jobs of this image ran at once lately: two wait' },
  { making: [3], waiting: [2], running: [1], says: 'a job takes the oldest, another is made' },
  { making: [4], waiting: [3], running: [1, 2], says: 'a second job, the same' },
  { making: [], waiting: [3, 4], running: [1, 2], says: 'two wait again' },
  { making: [], waiting: [3, 4], running: [2], says: 'the first job ends, its container goes with it' },
  { making: [5], waiting: [4], running: [2, 3], says: 'the next job starts in a fresh one' },
];
/** Steps the figure rests on its last moment before it starts again. */
const PAUSE = 1;
/** Without motion: both jobs running, containers waiting and being made. */
const STILL = 2;

const states = [
  { key: 'making', title: 'Being made', tile: 'border-dashed border-brand/50 text-fd-muted-foreground' },
  { key: 'waiting', title: 'Waiting', tile: 'border-brand/40 bg-brand-soft text-brand-ink' },
  { key: 'running', title: 'Running a job', tile: 'border-brand bg-brand font-semibold text-white' },
] as const;

/**
 * The warm containers of one image as jobs come and go: each serves one job, and is replaced as soon as it is
 * taken. It starts once it is scrolled to; for who asked for less motion, or without scripts, it rests on two
 * jobs running.
 */
export function WarmPool({ interval = 1900 }: { interval?: number }) {
  // `null`: not animated, resting on `STILL`
  const [step, setStep] = useState<number | null>(null);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setStep(0);
        timer = setInterval(() => setStep((s) => ((s ?? 0) + 1) % (moments.length + PAUSE)), interval);
      },
      // well inside the window, so the start is seen
      { rootMargin: '0px 0px -25% 0px' },
    );
    observer.observe(element);

    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, [interval]);

  const moment = moments[step === null ? STILL : Math.min(step, moments.length - 1)];

  return (
    <figure ref={ref} className="not-prose my-10 overflow-hidden rounded-xl border border-fd-border bg-fd-card">
      <div className="p-5 sm:p-6">
        <p className="mb-4 flex min-h-8 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 font-mono text-xs sm:min-h-0">
          <span className="text-fd-muted-foreground">rust:1</span>
          <span className="text-brand-ink">{moment.says}</span>
        </p>
        <div aria-hidden className="grid grid-cols-3 gap-2 sm:gap-4">
          {states.map(({ key, title, tile }) => (
            <div key={key} className="rounded-lg border border-fd-border bg-fd-background p-2.5 sm:p-4">
              <p className="text-xs font-semibold sm:text-sm">{title}</p>
              <div className="mt-3 grid h-[4.75rem] content-start gap-1.5">
                {moment[key].map((id) => (
                  <span
                    key={id}
                    className={cn(
                      'flex h-8 items-center justify-center rounded-md border font-mono text-[11px] motion-safe:animate-[rise_0.4s_ease-out]',
                      tile,
                    )}
                  >
                    warm-{id}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="border-t border-fd-border bg-fd-muted/50 px-5 py-3 text-xs text-fd-muted-foreground">
        The containers of one image, an example. A new one is made as soon as one is taken, while the job already runs.
      </figcaption>
    </figure>
  );
}
