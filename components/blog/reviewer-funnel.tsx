'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

type Candidate = {
  who: string;
  /** Where the name comes from. */
  from: string;
  verdict: 'asked' | 'skipped' | 'unread';
  why?: string;
};

/** Ada's merge request in the test repository, its blocks the most changed first; carol and dave made up. */
const blocks: { title: string; files: number; candidates: Candidate[] }[] = [
  {
    title: 'Front',
    files: 3,
    candidates: [
      { who: '@front', from: 'CODEOWNERS', verdict: 'skipped', why: 'a group, no account' },
      { who: '@ada', from: 'assay.toml', verdict: 'skipped', why: 'the author' },
      { who: 'carol', from: '2 reviews', verdict: 'asked' },
      { who: 'ada', from: '2 commits', verdict: 'skipped', why: 'seen already' },
    ],
  },
  {
    title: 'api',
    files: 1,
    candidates: [
      { who: 'carol', from: '1 review', verdict: 'skipped', why: 'suggested already' },
      { who: 'dave', from: '1 review', verdict: 'asked' },
      { who: 'bob', from: '3 commits', verdict: 'asked' },
      { who: 'ada', from: '1 commit', verdict: 'unread', why: 'two for api already' },
    ],
  },
];
/** The candidates in the order they are weighed. */
const order = blocks.flatMap((b, block) => b.candidates.map((c, i) => ({ ...c, block, i })));
/** Ticks the whole list rests once weighed, before it starts again. */
const REST = 3;

/**
 * Who a merge request is suggested to, one name after the other: for each block it changes, its declared
 * owners, then who reviewed it, then who changed it. It plays once it is scrolled to, in a loop; for who
 * asked for less motion, or without scripts, every name rests weighed.
 */
export function ReviewerFunnel({ interval = 1100 }: { interval?: number }) {
  // `null`: not animated, every name weighed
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
        timer = setInterval(() => setTick((t) => ((t ?? 0) + 1) % (order.length + 1 + REST)), interval);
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

  // how many names are weighed: none at the first tick, all of them once it rests
  const weighed = tick === null ? order.length : Math.min(tick, order.length);
  const current = tick !== null && weighed > 0 && weighed <= order.length && tick <= order.length ? weighed - 1 : -1;
  const asked = order.slice(0, weighed).filter((c) => c.verdict === 'asked');

  return (
    <figure ref={ref} className="not-prose my-10 overflow-hidden rounded-xl border border-fd-border bg-fd-card">
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-fd-border bg-fd-background px-3 py-2 text-xs">
          <span className="font-mono font-semibold">!42</span>
          <span className="grow">Sign in with a passkey</span>
          <span className="text-fd-muted-foreground">by ada</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {blocks.map((b, block) => (
            <div key={b.title} className="rounded-lg border border-fd-border bg-fd-background p-2">
              <p className="mb-1.5 flex items-baseline justify-between px-1.5 text-xs">
                <span className="font-semibold">{b.title}</span>
                <span className="font-mono text-[11px] text-fd-muted-foreground">
                  {b.files} file{b.files === 1 ? '' : 's'} changed
                </span>
              </p>
              <ol className="space-y-0.5">
                {b.candidates.map((c, i) => {
                  const at = order.findIndex((o) => o.block === block && o.i === i);
                  const done = at < weighed;
                  const now = at === current;

                  return (
                    <li
                      key={`${c.who}-${c.from}`}
                      className={cn(
                        'flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-md px-1.5 py-1 text-xs ring-brand transition-colors duration-300',
                        now && 'ring-2',
                        done && c.verdict === 'asked' && 'bg-brand-soft',
                      )}
                    >
                      <span
                        className={cn(
                          'font-mono',
                          done && c.verdict === 'asked' && 'font-semibold text-brand-ink',
                          done && c.verdict !== 'asked' && 'text-fd-muted-foreground line-through',
                        )}
                      >
                        {c.who}
                      </span>
                      <span className="text-[11px] text-fd-muted-foreground">{c.from}</span>
                      <span
                        className={cn(
                          'ml-auto text-[11px] transition-opacity duration-300',
                          done ? 'opacity-100' : 'opacity-0',
                          c.verdict === 'asked' ? 'font-medium text-brand-ink' : 'text-fd-muted-foreground',
                        )}
                      >
                        {c.verdict === 'asked' ? '✓ suggested' : c.why}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>

        <div className="flex min-h-8 flex-wrap items-center gap-2">
          <span
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-300',
              asked.length ? 'bg-brand text-white' : 'border border-dashed border-fd-border text-fd-muted-foreground',
            )}
          >
            {asked.length ? `Ask ${asked.map((c) => `@${c.who}`).join(', ')} to review` : 'No one to suggest yet'}
          </span>
        </div>
      </div>
      <figcaption className="border-t border-fd-border bg-fd-muted/50 px-5 py-3 text-xs text-fd-muted-foreground">
        Ada&apos;s merge request changes three files of Front and one of api, in the test repository, where carol and
        dave reviewed changes. Block by block, the most changed first: who is named for it, who reviewed it, who changed
        it. Two a block, five in all, and never the author, someone asked already, a bot, or anyone below Reporter on
        the project.
      </figcaption>
    </figure>
  );
}
