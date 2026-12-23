'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/** Each moment of the example: KiB of log the job printed, what Forgust stored of it, and what is said. */
const moments: { up: boolean; printed: number; stored: number; says: string }[] = [
  { up: true, printed: 40, stored: 40, says: 'log frames, as the job prints' },
  { up: true, printed: 68, stored: 68, says: 'log frames, as the job prints' },
  { up: true, printed: 96, stored: 96, says: 'log frames, as the job prints' },
  { up: false, printed: 128, stored: 96, says: 'connection lost: the job runs on' },
  { up: false, printed: 160, stored: 96, says: 'next try in 2 s' },
  { up: false, printed: 192, stored: 96, says: 'next try in 4 s' },
  { up: true, printed: 200, stored: 96, says: 'Resume: I hold 200 KiB' },
  { up: true, printed: 200, stored: 96, says: 'Resumed: continue, I have 96 KiB' },
  { up: true, printed: 216, stored: 216, says: 'a log frame from byte 98,304 on' },
  { up: true, printed: 240, stored: 240, says: 'log frames, as the job prints' },
];
const FULL = 256;
/** Steps the figure rests on its last moment before it starts again. */
const PAUSE = 2;
/** Without motion: Forgust's answer, the part it lacks in sight. */
const STILL = 7;

/**
 * A job's log on both sides of a connection that drops, then comes back: the runner's copy grows on, and Forgust's
 * offset says where to go on from. It starts once it is scrolled to; for who asked for less motion, or without
 * scripts, it rests on the answer.
 */
export function LogResume({ interval = 1300 }: { interval?: number }) {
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

  const { up, printed, stored, says } = moments[step === null ? STILL : Math.min(step, moments.length - 1)];
  const bar = 'absolute inset-y-0 left-0 transition-[width] duration-500 ease-out';

  return (
    <figure ref={ref} className="not-prose my-10 overflow-hidden rounded-xl border border-fd-border bg-fd-card">
      <div className="p-5 sm:p-6">
        <p className="sr-only">
          The connection drops when Forgust has stored 96 KiB of a log. The job goes on to 200 KiB. Once back, the
          runner is told 96 KiB, and sends the rest from there.
        </p>
        <div aria-hidden>
          <p className="mb-2 flex items-baseline justify-between text-xs">
            <span className="font-semibold">Runner</span>
            <span className="font-mono text-fd-muted-foreground tabular-nums">{printed} KiB printed</span>
          </p>
          <div className="relative h-8 overflow-hidden rounded-md bg-fd-muted">
            <span className={cn(bar, 'bg-brand/30')} style={{ width: `${(printed / FULL) * 100}%` }} />
            <span className={cn(bar, 'bg-brand')} style={{ width: `${(stored / FULL) * 100}%` }} />
          </div>

          <div className="my-3 flex items-center gap-3">
            <span className={cn('h-0 flex-1 border-t-2', up ? 'border-brand' : 'border-dashed border-fd-border')} />
            <span
              className={cn(
                'rounded-full border px-3 py-1 text-center font-mono text-[11px]',
                up
                  ? 'border-brand/40 bg-brand-soft text-brand-ink'
                  : 'border-fd-border bg-fd-muted text-fd-muted-foreground',
              )}
            >
              {says}
            </span>
            <span className={cn('h-0 flex-1 border-t-2', up ? 'border-brand' : 'border-dashed border-fd-border')} />
          </div>

          <div className="relative h-8 overflow-hidden rounded-md bg-fd-muted">
            <span className={cn(bar, 'bg-brand')} style={{ width: `${(stored / FULL) * 100}%` }} />
          </div>
          <p className="mt-2 flex items-baseline justify-between text-xs">
            <span className="font-semibold">Forgust</span>
            <span className="font-mono text-fd-muted-foreground tabular-nums">{stored} KiB stored</span>
          </p>
        </div>
      </div>
      <figcaption className="border-t border-fd-border bg-fd-muted/50 px-5 py-3 text-xs text-fd-muted-foreground">
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-brand" /> stored by Forgust
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-brand/30" /> held by the runner alone
          </span>
          <span>An example. Forgust&apos;s offset says where the runner goes on from.</span>
        </span>
      </figcaption>
    </figure>
  );
}
