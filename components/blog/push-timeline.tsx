'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/** A map run: from the push it starts on to how it ends. Times on a scale of 100. */
type Run = { lane: 0 | 1; from: number; to: number; end: 'mapped' | 'given up' | 'failed'; commit: string };

const runs: Run[] = [
  { lane: 0, from: 4, to: 18, end: 'mapped', commit: '4b1e9f02' },
  { lane: 0, from: 26, to: 41, end: 'given up', commit: 'a7c35d18' },
  { lane: 0, from: 41, to: 60, end: 'failed', commit: 'e2f08b6c' },
  { lane: 0, from: 70, to: 88, end: 'mapped', commit: '9d41c7aa' },
  { lane: 1, from: 10, to: 26, end: 'mapped', commit: '5c0d2e91' },
  { lane: 1, from: 48, to: 64, end: 'mapped', commit: 'b83f61d4' },
];
const MERGED = 77;
/** When the merged merge request's map goes. */
const SWEPT = 82;
const lanes = ['main', '!42'];

/** What the Smart View page of the default branch says, from one moment to the next. */
const says: { from: number; text: string; map?: string }[] = [
  { from: 0, text: 'No map yet: the default branch is mapped at its next commit.' },
  { from: 4, text: 'The code is being mapped by pipeline #1: the map shows here when it is done.' },
  { from: 18, text: 'No message: the map shown is the latest commit’s.', map: '4b1e9f02' },
  {
    from: 26,
    text: 'A newer commit (a7c35d18) is being mapped by pipeline #2: this is the map of the one before.',
    map: '4b1e9f02',
  },
  {
    from: 41,
    text: 'A newer commit (e2f08b6c) is being mapped by pipeline #3: this is the map of the one before.',
    map: '4b1e9f02',
  },
  {
    from: 60,
    text: 'The commit e2f08b6c could not be mapped (pipeline #3): the job ended (failed) without a report. This is the map of an earlier one.',
    map: '4b1e9f02',
  },
  {
    from: 70,
    text: 'A newer commit (9d41c7aa) is being mapped by pipeline #4: this is the map of the one before.',
    map: '4b1e9f02',
  },
  { from: 88, text: 'No message: the map shown is the latest commit’s.', map: '9d41c7aa' },
];
const sayingAt = (t: number) => says.filter((s) => s.from <= t).length - 1;

const endColors: Record<Run['end'], string> = {
  mapped: 'bg-brand',
  'given up': 'border border-dashed border-fd-muted-foreground/70 bg-fd-muted',
  failed: 'bg-red-500',
};

/**
 * The map runs of a branch and of a merge request over a few pushes: one kept, one given up for a newer
 * commit, one failed, and the merge request's map gone once it is merged; under them, what the page says.
 * It plays once it is scrolled to, in a loop; for who asked for less motion, or without scripts, it rests
 * at its end with every message listed.
 */
export function PushTimeline({ tick = 110 }: { tick?: number }) {
  // `null`: not animated, at its end
  const [t, setT] = useState<number | null>(null);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setT(0);
        // past the end, it holds a while before it starts again
        timer = setInterval(() => setT((v) => ((v ?? 0) >= 118 ? 0 : (v ?? 0) + 1)), tick);
      },
      // well inside the window, so the start is seen
      { rootMargin: '0px 0px -25% 0px' },
    );
    observer.observe(element);

    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, [tick]);

  const now = Math.min(t ?? 100, 100);
  const current = sayingAt(now);

  return (
    <figure ref={ref} className="not-prose my-10 overflow-hidden rounded-xl border border-fd-border bg-fd-card">
      <div className="space-y-4 p-5 sm:p-6">
        <div className="grid grid-cols-[2.5rem_1fr] gap-x-2 sm:grid-cols-[3.5rem_1fr]">
          {lanes.map((lane, l) => (
            <div key={lane} className="contents">
              <span className="self-center font-mono text-[11px] font-semibold text-fd-muted-foreground">{lane}</span>
              <div className="relative h-14 border-b border-fd-border">
                {runs
                  .filter((r) => r.lane === l)
                  .map((r) => {
                    const started = now >= r.from;
                    const done = now >= r.to;
                    const width = ((Math.min(now, r.to) - r.from) / 100) * 100;
                    // a merge request merged: its map goes
                    const gone = l === 1 && now >= SWEPT;

                    return (
                      <div key={r.commit} className={cn('transition-opacity duration-500', !started && 'opacity-0')}>
                        <span
                          className="absolute top-1 -translate-x-1/2 font-mono text-[10px] text-fd-muted-foreground"
                          style={{ left: `${r.from}%` }}
                        >
                          {r.commit.slice(0, 4)}
                        </span>
                        <span
                          className="absolute top-[1.35rem] size-2 -translate-x-1/2 rounded-full bg-fd-foreground"
                          style={{ left: `${r.from}%` }}
                        />
                        <span
                          className={cn(
                            'absolute top-[2.1rem] h-2.5 rounded-full transition-opacity duration-500',
                            done ? endColors[r.end] : 'bg-brand/40',
                            gone && 'opacity-30',
                          )}
                          style={{ left: `${r.from}%`, width: `${Math.max(width, started ? 0.8 : 0)}%` }}
                        />
                        {done && (
                          <span
                            className={cn(
                              'absolute top-[2.9rem] -translate-x-1/2 font-mono text-[9px] whitespace-nowrap',
                              r.end === 'failed' ? 'text-red-600 dark:text-red-400' : 'text-fd-muted-foreground',
                            )}
                            style={{ left: `${(r.from + r.to) / 2}%` }}
                          >
                            {r.end === 'mapped' ? '✓ kept' : r.end}
                          </span>
                        )}
                      </div>
                    );
                  })}
                {l === 1 && now >= MERGED && (
                  <span
                    className="absolute top-1 bottom-0 border-l-2 border-brand pl-1 font-mono text-[10px] text-brand-ink"
                    style={{ left: `${MERGED}%` }}
                  >
                    merged{now >= SWEPT && <span className="hidden sm:inline">: its map goes</span>}
                  </span>
                )}
                <span
                  aria-hidden
                  className={cn('absolute top-0 bottom-0 w-px bg-fd-foreground/40', t === null && 'hidden')}
                  style={{ left: `${now}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-fd-border bg-fd-background p-3">
          <p className="mb-2 font-mono text-[10px] tracking-wider text-fd-muted-foreground uppercase">
            The Smart View of main says
          </p>
          {t === null ? (
            <ol className="space-y-1.5 text-xs">
              {says.slice(1).map((s) => (
                <li key={s.from} className={cn(s.text.startsWith('No message') && 'text-fd-muted-foreground')}>
                  {s.text}
                </li>
              ))}
            </ol>
          ) : (
            <p
              aria-live="polite"
              className={cn(
                'min-h-10 text-xs',
                says[current].text.startsWith('The commit') && 'text-red-700 dark:text-red-400',
                says[current].text.startsWith('No message') && 'text-fd-muted-foreground',
              )}
            >
              {says[current].text}
            </p>
          )}
        </div>
      </div>
      <figcaption className="border-t border-fd-border bg-fd-muted/50 px-5 py-3 text-xs text-fd-muted-foreground">
        Four pushes to main and two to a merge request, a run each. A push over a commit still being mapped gives up its
        run; a run that fails leaves the last map in place; a merge request merged loses its map. The commits are made
        up; the messages are the page&apos;s.
      </figcaption>
    </figure>
  );
}
