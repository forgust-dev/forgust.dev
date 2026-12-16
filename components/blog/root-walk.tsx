'use client';
import { useEffect, useRef, useState } from 'react';
import { demoBlocks, walk } from '@/components/blog/demo-repo';
import { cn } from '@/lib/cn';

/** The files walked, one after the other. */
const paths = [
  'crates/core/migrations/0001_init.sql',
  'crates/core/src/lib.rs',
  'web/tools/gen/package.json',
  'web/Dockerfile',
  'README.md',
];
const walks = paths.map((path) => ({ path, ...walk(path) }));
/** Every root of the map, by name. */
const roots = demoBlocks.flatMap((b) => b.roots).sort((a, b) => a.localeCompare(b));
/** Steps a walk rests on its block before the next file. */
const PAUSE = 2;
/** Each step: the file walked, and how many of its folders were looked up. */
const steps = walks.flatMap((w, file) => [
  ...w.checked.map((_, i) => ({ file, seen: i + 1 })),
  ...Array.from({ length: PAUSE }, () => ({ file, seen: w.checked.length })),
]);
/** Without motion: the walk that shows the most, every result listed. */
const STILL = { file: 2, seen: walks[2].checked.length };

/**
 * A file's path walked up a folder at a time, until one is the root of a block: its block, the deepest
 * root holding it. It plays once it is scrolled to, five files in a loop; for who asked for less motion, or
 * without scripts, one walk rests whole, with the block of each file.
 */
export function RootWalk({ interval = 850 }: { interval?: number }) {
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
        timer = setInterval(() => setStep((s) => ((s ?? 0) + 1) % steps.length), interval);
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

  const { file, seen } = step === null ? STILL : steps[step];
  const current = walks[file];
  const done = seen === current.checked.length;
  const looking = current.checked[seen - 1];
  const found = done ? current.block : undefined;

  return (
    <figure ref={ref} className="not-prose my-10 overflow-hidden rounded-xl border border-fd-border bg-fd-card">
      <div className="space-y-5 p-5 sm:p-6">
        <div>
          <p className="mb-2 font-mono text-[10px] tracking-wider text-fd-muted-foreground uppercase">
            The roots of the blocks
          </p>
          <ul className="flex flex-wrap gap-1.5 font-mono text-[11px]">
            {roots.map((root) => (
              <li
                key={root}
                className={cn(
                  'rounded-md border px-1.5 py-0.5 transition-colors duration-300',
                  root === looking && found
                    ? 'border-brand bg-brand font-semibold text-white'
                    : 'border-fd-border bg-fd-background text-fd-muted-foreground',
                )}
              >
                {root}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-lg border border-fd-border bg-fd-background p-4">
          <p aria-hidden className="font-mono text-xs break-all sm:text-sm">
            {looking === '.' ? (
              <span className="text-fd-muted-foreground">{current.path}</span>
            ) : (
              <>
                <span className={cn('rounded-sm transition-colors', found ? 'bg-brand text-white' : 'bg-brand-soft')}>
                  {looking}
                </span>
                <span className="text-fd-muted-foreground/60">{current.path.slice(looking.length)}</span>
              </>
            )}
          </p>
          <ol className="mt-3 space-y-1 font-mono text-[11px]">
            {current.checked.slice(0, seen).map((folder, i) => {
              const last = i === seen - 1;
              const hit = last && found;

              return (
                <li key={folder} className="flex flex-wrap items-center gap-x-2">
                  <span className={cn(last ? 'text-fd-foreground' : 'text-fd-muted-foreground')}>
                    {folder === '.' ? '(the top)' : folder}
                  </span>
                  {hit ? (
                    <span className="rounded bg-brand px-1.5 py-px font-sans font-medium text-white">
                      ✓ the root of {found.id}
                    </span>
                  ) : (
                    <span className="font-sans text-fd-muted-foreground">
                      ✗{last && done ? ' no block: counted apart' : ''}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        <ul className="divide-y divide-fd-border rounded-lg border border-fd-border font-mono text-xs">
          {walks.map((w, i) => {
            // the files already walked, and this one once it is
            const shown = step === null || i < file || (i === file && done);

            return (
              <li
                key={w.path}
                className={cn(
                  'flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 px-3 py-1.5 transition-colors',
                  i === file && 'bg-fd-muted/50',
                )}
              >
                <span className="min-w-0 truncate">{w.path}</span>
                <span className={cn(shown && w.block ? 'text-brand-ink' : 'text-fd-muted-foreground')}>
                  {shown ? (w.block ? `→ ${w.block.id}` : '→ no block') : '…'}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <figcaption className="border-t border-fd-border bg-fd-muted/50 px-5 py-3 text-xs text-fd-muted-foreground">
        A file belongs to the block with the deepest root that holds it: its path is walked up, a folder at a time,
        until one is a root. assay.toml says <code>web/tools/gen</code> is no block, so its files fall to web.
      </figcaption>
    </figure>
  );
}
