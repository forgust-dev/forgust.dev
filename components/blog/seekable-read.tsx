'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/** A 5.4 MiB log in frames of 1 MiB: where each starts in the log, and its size there. */
const frames = [0, 1, 2, 3, 4, 5].map((i) => ({ start: i, len: i < 5 ? 1 : 0.4 }));
const logSize = 5.4;
/** The range the page asks for, in MiB of log: it falls in frames 3 and 4. */
const range = { from: 2.6, to: 3.4 };
const hit = (f: (typeof frames)[number]) => f.start < range.to && f.start + f.len > range.from;

const steps = [
  <>
    The log page asks for <b>2.6 to 3.4 MiB</b> of a 5.4 MiB log.
  </>,
  <>
    Forgust reads the <b>table</b> from the end of the file: the size of each frame, compressed and not.
  </>,
  <>
    The range falls in <b>frames 3 and 4</b>. Only their bytes are fetched from the blob store.
  </>,
  <>
    Those two are decompressed: <b>2 MiB</b> of log, not 5.4. The rest of the file is never read.
  </>,
];
/** Steps the figure rests on the last one before it starts again. */
const PAUSE = 2;

/**
 * A read by range from a log in zstd's seekable format, step by step: the table, the frames that hold
 * the range, then only those decompressed. It starts once it is scrolled to. For who asked for less
 * motion, or without scripts, it shows the last step and every step's text.
 */
export function SeekableRead({ interval = 2200 }: { interval?: number }) {
  // `null`: not animated, the last step shown with every text
  const [tick, setTick] = useState<number | null>(null);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setTick(0);
        timer = setInterval(() => setTick((t) => ((t ?? 0) + 1) % (steps.length + PAUSE)), interval);
      },
      { rootMargin: '0px 0px -25% 0px' },
    );
    observer.observe(element);

    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, [interval]);

  const step = tick === null ? steps.length - 1 : Math.min(tick, steps.length - 1);
  const tableLit = step >= 1;
  const framesLit = step >= 2;
  const decompressed = step >= 3;

  return (
    <figure ref={ref} className="not-prose my-10 overflow-hidden rounded-xl border border-fd-border bg-fd-card">
      <div className="space-y-6 p-5 sm:p-6">
        {/* the stored file: small frames, the table at the end */}
        <div>
          <p className="mb-2 font-mono text-[11px] tracking-wider text-fd-muted-foreground uppercase">
            job.log.zst, in the blob store
          </p>
          <div className="flex gap-1">
            {frames.map((f, i) => (
              <span
                key={f.start}
                className={cn(
                  'flex h-9 items-center justify-center rounded-md border font-mono text-[11px] transition-colors duration-500',
                  framesLit && hit(f)
                    ? 'border-brand bg-brand text-white'
                    : 'border-fd-border bg-fd-background text-fd-muted-foreground',
                )}
                style={{ flex: f.len }}
              >
                {i + 1}
              </span>
            ))}
            <span
              className={cn(
                'flex h-9 items-center justify-center rounded-md border border-dashed px-2 font-mono text-[11px] transition-colors duration-500',
                tableLit ? 'border-brand bg-brand-soft text-brand-ink' : 'border-fd-border text-fd-muted-foreground',
              )}
              style={{ flex: 0.7 }}
            >
              table
            </span>
          </div>
        </div>

        {/* the log the file holds, with the range asked for */}
        <div>
          <p className="mb-2 font-mono text-[11px] tracking-wider text-fd-muted-foreground uppercase">
            the log, 5.4 MiB
          </p>
          <div className="relative">
            <div className="flex gap-1">
              {frames.map((f) => (
                <span
                  key={f.start}
                  className={cn(
                    'h-6 rounded-sm transition-colors duration-500',
                    decompressed && hit(f) ? 'bg-brand/30' : 'bg-fd-muted',
                  )}
                  style={{ flex: f.len }}
                />
              ))}
              <span style={{ flex: 0.7 }} />
            </div>
            {/* the range, over the log (the table's place left out of the scale) */}
            <span
              className={cn(
                'absolute inset-y-0 rounded-sm border-2 border-brand transition-colors duration-500',
                decompressed ? 'bg-brand' : 'bg-transparent',
              )}
              style={{
                left: `${(range.from / (logSize + 0.7)) * 100}%`,
                width: `${((range.to - range.from) / (logSize + 0.7)) * 100}%`,
              }}
            />
          </div>
          <div className="mt-1 flex font-mono text-[10px] text-fd-muted-foreground">
            {frames.map((f) => (
              <span key={f.start} style={{ flex: f.len }}>
                {f.start} MiB
              </span>
            ))}
            <span style={{ flex: 0.7 }} />
          </div>
        </div>
      </div>

      <figcaption className="border-t border-fd-border bg-fd-muted/50 px-5 py-3 text-xs text-fd-muted-foreground">
        {tick === null ? (
          <ol className="list-decimal space-y-1 pl-4">
            {steps.map((text, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: steps in their order
              <li key={i}>{text}</li>
            ))}
          </ol>
        ) : (
          <p className="flex items-start gap-3" aria-live="polite">
            <span className="flex shrink-0 gap-1 pt-1">
              {steps.map((_, i) => (
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: steps in their order
                  key={i}
                  className={cn('size-1.5 rounded-full', i <= step ? 'bg-brand' : 'bg-fd-muted-foreground/30')}
                />
              ))}
            </span>
            <span>{steps[step]}</span>
          </p>
        )}
      </figcaption>
    </figure>
  );
}
