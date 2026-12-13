'use client';
import { useEffect, useRef, useState } from 'react';
import {
  formatNumber,
  formatSize,
  frames,
  framesFor,
  framesSize,
  logSize,
  MiB,
  tableSize,
} from '@/components/blog/example-log';
import { cn } from '@/lib/cn';

/** The most a read of the log API returns at once. */
const PIECE = MiB;
/** Where its reads start: every half MiB of the example log, up to its last piece. */
const offsets = Array.from({ length: (logSize - PIECE) / (MiB / 2) + 1 }, (_, i) => (i * MiB) / 2);
/** Steps the window rests on the last read before it starts again. */
const PAUSE = 2;
/** Without motion: a read across two frames. */
const STILL = 3;
/** Of the file's strip, the share the table takes: at scale, its few bytes would not show. */
const TABLE_SHARE = 8;

/** Each frame on the log's strip and on the file's, in percent of their widths. */
const strips = frames.map((frame) => ({
  log: { left: (frame.start / logSize) * 100, width: (frame.len / logSize) * 100 },
  file: {
    left: (frame.at / framesSize) * (100 - TABLE_SHARE),
    width: (frame.compressed / framesSize) * (100 - TABLE_SHARE),
  },
}));

const ratio = (logSize / (framesSize + tableSize)).toFixed(1);

/**
 * A window of 1 MiB sliding over a compressed log, a read of the log API from one offset after the other: the
 * frames that hold each piece light up, in the log and in the file, and only those are read and decompressed.
 * It starts once it is scrolled to; for who asked for less motion, or without scripts, it rests on a read
 * across two frames.
 */
export function FrameWindow({ interval = 1100 }: { interval?: number }) {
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
        timer = setInterval(() => setStep((s) => ((s ?? 0) + 1) % (offsets.length + PAUSE)), interval);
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

  const offset = offsets[step === null ? STILL : Math.min(step, offsets.length - 1)];
  const end = Math.min(offset + PIECE, logSize);
  const read = framesFor(offset, end);
  const lit = new Set(read.map((frame) => frames.indexOf(frame)));
  const first = read[0];
  const last = read[read.length - 1];
  const numbers = [...lit].map((i) => i + 1);

  return (
    <figure ref={ref} className="not-prose my-10 overflow-hidden rounded-xl border border-fd-border bg-fd-card">
      <div className="p-5 sm:p-6">
        <p className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 font-mono text-xs">
          <span className="text-fd-muted-foreground">the log · {formatSize(logSize)}</span>
          <span className="text-brand-ink">GET …/trace?offset={offset}</span>
        </p>

        <div aria-hidden>
          <div className="relative h-9">
            {strips.map(({ log }, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: the frames of a fixed log
                key={i}
                // the number on the left: the window's edges fall on the middles of frames
                className={cn(
                  'absolute inset-y-0 flex items-center border-y border-l pl-2 font-mono text-[11px] transition-colors duration-300',
                  i === 0 && 'rounded-l-md',
                  i === strips.length - 1 && 'rounded-r-md border-r',
                  lit.has(i)
                    ? 'border-brand/40 bg-brand-soft text-brand-ink'
                    : 'border-fd-border bg-fd-background text-fd-muted-foreground',
                )}
                style={{ left: `${log.left}%`, width: `${log.width}%` }}
              >
                {i + 1}
              </span>
            ))}
            <span
              className="absolute -inset-y-1 rounded-md border-2 border-brand transition-[left] duration-500 ease-out"
              style={{ left: `${(offset / logSize) * 100}%`, width: `${(PIECE / logSize) * 100}%` }}
            />
          </div>

          <svg aria-hidden="true" className="block h-12 w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            {strips.map(({ log, file }, i) => (
              <polygon
                // biome-ignore lint/suspicious/noArrayIndexKey: the frames of a fixed log
                key={i}
                points={`${log.left},0 ${log.left + log.width},0 ${file.left + file.width},100 ${file.left},100`}
                className={cn(
                  'transition-colors duration-300',
                  lit.has(i) ? 'fill-brand/25' : 'fill-fd-muted-foreground/10',
                )}
              />
            ))}
          </svg>

          <div className="relative h-9">
            {strips.map(({ file }, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: the frames of a fixed log
                key={i}
                className={cn(
                  'absolute inset-y-0 flex items-center justify-center border-y border-l font-mono text-[11px] transition-colors duration-300',
                  i === 0 && 'rounded-l-md',
                  lit.has(i)
                    ? 'border-brand bg-brand font-semibold text-white'
                    : 'border-fd-border bg-fd-muted text-fd-muted-foreground',
                )}
                style={{ left: `${file.left}%`, width: `${file.width}%` }}
              >
                {i + 1}
              </span>
            ))}
            <span
              className="absolute inset-y-0 right-0 flex items-center justify-center rounded-r-md border border-fd-foreground bg-fd-foreground font-mono text-xs text-fd-background"
              style={{ width: `${TABLE_SHARE}%` }}
            >
              ≡
            </span>
          </div>
        </div>

        <p className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 font-mono text-xs text-fd-muted-foreground">
          <span>
            the file · {formatSize(framesSize + tableSize)}, {ratio}× smaller
          </span>
          <span>≡ the table, {tableSize} bytes</span>
        </p>

        <dl className="mt-5 grid gap-3 border-t border-fd-border pt-4 font-mono text-xs sm:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <dt className="text-[10px] tracking-wider text-fd-muted-foreground uppercase">Read from the file</dt>
            <dd className="mt-1">
              the table, then bytes {formatNumber(first.at)}–{formatNumber(last.at + last.compressed - 1)}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] tracking-wider text-fd-muted-foreground uppercase">Decompressed</dt>
            <dd className="mt-1">
              {numbers.length === 1 ? `frame ${numbers[0]}` : `frames ${numbers[0]} and ${numbers[1]}`},{' '}
              {formatSize(read.reduce((total, frame) => total + frame.len, 0))}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] tracking-wider text-fd-muted-foreground uppercase">Sent back</dt>
            <dd className="mt-1 text-brand-ink">
              {formatSize(end - offset)} {offset === 0 ? 'from the start' : `from ${formatNumber(offset / MiB)} MiB in`}
            </dd>
          </div>
        </dl>
      </div>
      <figcaption className="border-t border-fd-border bg-fd-muted/50 px-5 py-3 text-xs text-fd-muted-foreground">
        A read of 1 MiB, from any offset. The table at the end of the file says which frames hold that piece: only they
        are read and decompressed, 2 MiB at most.
      </figcaption>
    </figure>
  );
}
