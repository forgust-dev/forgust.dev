'use client';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/** KiB in each update of the example: GitLab Runner sends one every 3 seconds. */
const UPDATE = 4;
/** The updates that fill a chunk of 128 KiB. */
const UPDATES = 32;
const updates = Array.from({ length: UPDATES }, (_, i) => i + 1);
const number = new Intl.NumberFormat('en');

/** KiB written by the first `n` updates when each one wrote the chunk again, whole. */
const rewritten = (n: number) => (UPDATE * n * (n + 1)) / 2;
/** KiB written by the first `n` updates when each one is a row of its own. */
const appended = (n: number) => UPDATE * n;

function Panel({
  title,
  code,
  written,
  detail,
  accent = false,
  children,
}: {
  title: string;
  code: string;
  /** KiB written so far. */
  written: number;
  detail: string;
  accent?: boolean;
  /** The bars, one per update. */
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-lg border border-fd-border bg-fd-background p-4">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-sm font-semibold">{title}</span>
        <code className="font-mono text-[11px] text-fd-muted-foreground">{code}</code>
      </p>
      <div aria-hidden className="mt-4 flex h-28 items-end gap-px border-b border-fd-border">
        {children}
      </div>
      <p aria-hidden className="mt-3 font-mono text-2xl font-semibold tabular-nums">
        <span className={cn(accent && 'text-brand-ink')}>{number.format(written)}</span>
        <span className="ml-1.5 font-sans text-sm font-normal text-fd-muted-foreground">KiB written</span>
      </p>
      <p aria-hidden className="mt-0.5 text-xs text-fd-muted-foreground">
        {detail}
      </p>
    </div>
  );
}

/**
 * 32 updates of 4 KiB going into a chunk of 128 KiB, before and now: before, each one wrote the chunk again and
 * left the version it replaced on disk until vacuum; now each one is a row. It plays once it is scrolled to,
 * then waits to be replayed. For who asked for less motion, or without scripts, it simply shows the end.
 */
export function ChunkRewrite({ interval = 150 }: { interval?: number }) {
  // `null`: not animated, the 32 updates shown
  const [step, setStep] = useState<number | null>(null);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setStep(0);
      },
      // well inside the window, so the start is seen
      { rootMargin: '0px 0px -25% 0px' },
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  // one update after the other, until the chunk is full
  useEffect(() => {
    if (step === null || step >= UPDATES) return;
    const timer = setTimeout(() => setStep(step + 1), step === 0 ? 400 : interval);

    return () => clearTimeout(timer);
  }, [step, interval]);

  const n = step ?? UPDATES;
  const dead = Math.max(n - 1, 0);
  const bar = 'flex-1 origin-bottom rounded-t-[2px] transition-transform duration-200 ease-out';

  return (
    <figure ref={ref} className="not-prose my-10 overflow-hidden rounded-xl border border-fd-border bg-fd-card">
      <div className="p-5 sm:p-6">
        <p className="sr-only">
          32 updates of 4 KiB fill a chunk of 128 KiB. Before, they wrote 2,112 KiB in all; now, 128 KiB.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Panel
            title="Before"
            code="data = data || $3"
            written={rewritten(n)}
            detail={`${dead} dead ${dead === 1 ? 'version' : 'versions'} of the chunk, until vacuum`}
          >
            {updates.map((u) => (
              <span
                key={u}
                className={cn(bar, u > n ? 'scale-y-0' : u === n ? 'bg-brand' : 'bg-fd-muted-foreground/25')}
                style={{ height: `${(u / UPDATES) * 100}%` }}
              />
            ))}
          </Panel>
          <Panel
            title="Now"
            code="a row per update"
            written={appended(n)}
            detail={`${n} ${n === 1 ? 'row' : 'rows'}, none written twice`}
            accent
          >
            {updates.map((u) => (
              <span
                key={u}
                className={cn(bar, 'bg-brand', u > n && 'scale-y-0')}
                style={{ height: `${100 / UPDATES}%` }}
              />
            ))}
          </Panel>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 text-xs text-fd-muted-foreground">
          <span aria-hidden className="font-mono tabular-nums">
            update {n} of {UPDATES} · {appended(n)} KiB of log
          </span>
          <button
            type="button"
            onClick={() => setStep(0)}
            className={cn(
              'rounded-full border border-fd-border px-3 py-1 font-medium transition-colors hover:border-brand/50 hover:text-fd-foreground',
              step !== UPDATES && 'invisible',
            )}
          >
            Replay
          </button>
        </div>
      </div>
      <figcaption className="border-t border-fd-border bg-fd-muted/50 px-5 py-3 text-xs text-fd-muted-foreground">
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-brand" /> written by the update
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-fd-muted-foreground/25" /> a version it replaced, dead
          </span>
          <span>
            A live log in updates of 4 KiB, one every 3 seconds, as bytes written to Postgres. The two sides are drawn
            to the same scale.
          </span>
        </span>
      </figcaption>
    </figure>
  );
}
