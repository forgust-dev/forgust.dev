'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

type Identity = {
  name: string;
  email: string;
  /** The name `.mailmap` gives it. */
  mailmap?: string;
  /** Why it is a bot: left out. */
  bot?: string;
  /** The person it counts as. */
  person?: string;
};

/** The authors of a history's commits, by the person they turn out to be. */
const groups: { why?: string; identities: Identity[] }[] = [
  {
    why: 'joined by .mailmap',
    identities: [
      { name: 'Zoé', email: 'zoe@example.com', person: 'Zoé' },
      { name: 'zoe-codes', email: '…@users.noreply.github.com', mailmap: 'Zoé', person: 'Zoé' },
    ],
  },
  {
    why: 'same address',
    identities: [
      { name: 'Ada', email: 'ada@example.com', person: 'Ada' },
      { name: 'Ada Lovelace', email: 'ada@example.com', person: 'Ada' },
    ],
  },
  {
    why: 'same name',
    identities: [
      { name: 'Eve', email: 'eve@work.example', person: 'Eve' },
      { name: 'Eve', email: 'eve@home.example', person: 'Eve' },
    ],
  },
  { identities: [{ name: 'dependabot[bot]', email: '…@users.noreply.github.com', bot: '[bot] in its name' }] },
  { identities: [{ name: 'Luca Renovatelli', email: 'luca@renovatebot.com', person: 'Luca' }] },
];
const identities = groups.flatMap((g) => g.identities);
const people = [...new Set(identities.flatMap((i) => (i.person ? [i.person] : [])))];

const stages = ['.mailmap', 'Bots out', 'One per name or address', 'People'];
/** The stage shown at each tick: none first, then each, the last held a while. */
const ticks = [0, 1, 2, 3, 4, 4, 4];

/**
 * The authors of a history's commits made people: `.mailmap` applied, bots left out, then one person per
 * name or address shared. It plays once it is scrolled to, in a loop; for who asked for less motion, or
 * without scripts, every stage shows at once.
 */
export function IdentityMerge({ interval = 1500 }: { interval?: number }) {
  // `null`: not animated, every stage shown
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
        timer = setInterval(() => setTick((t) => ((t ?? 0) + 1) % ticks.length), interval);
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

  const stage = tick === null ? stages.length : ticks[tick];
  const mapped = stage >= 1;
  const sorted = stage >= 2;
  const joined = stage >= 3;
  const counted = stage >= 4;

  return (
    <figure ref={ref} className="not-prose my-10 overflow-hidden rounded-xl border border-fd-border bg-fd-card">
      <div className="space-y-4 p-5 sm:p-6">
        <ol className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-medium sm:text-[11px]">
          {stages.map((name, i) => (
            <li
              key={name}
              className={cn(
                'flex items-center justify-center rounded-md border px-1 py-1 leading-tight transition-colors duration-300',
                stage === i + 1
                  ? 'border-brand bg-brand text-white'
                  : stage > i + 1
                    ? 'border-brand/40 bg-brand-soft text-brand-ink'
                    : 'border-fd-border bg-fd-background text-fd-muted-foreground',
              )}
            >
              {name}
            </li>
          ))}
        </ol>

        <div className="space-y-2">
          {groups.map((group) => (
            <div
              key={`${group.identities[0].name} ${group.identities[0].email}`}
              className={cn(
                'relative rounded-lg border transition-colors duration-500',
                joined && group.why ? 'border-brand/60' : 'border-transparent',
              )}
            >
              {group.why && (
                <span
                  className={cn(
                    'absolute -top-2 right-2 rounded-full bg-brand px-2 py-px text-[10px] font-medium text-white transition-opacity duration-500',
                    joined ? 'opacity-100' : 'opacity-0',
                  )}
                >
                  {group.why}
                </span>
              )}
              <ul className="divide-y divide-fd-border/60">
                {group.identities.map((id) => {
                  const gone = sorted && id.bot;

                  return (
                    <li
                      key={`${id.name} ${id.email}`}
                      className={cn(
                        'flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 transition-opacity duration-500',
                        gone && 'opacity-45',
                      )}
                    >
                      <span className={cn('min-w-0 grow', gone && 'line-through')}>
                        <span className="block text-sm font-medium">{id.name}</span>
                        <span className="block truncate font-mono text-[11px] text-fd-muted-foreground">
                          {id.email}
                        </span>
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {id.mailmap && mapped && (
                          <span className="rounded-md bg-brand-soft px-1.5 py-0.5 font-mono text-brand-ink">
                            .mailmap → {id.mailmap}
                          </span>
                        )}
                        {id.bot && sorted && (
                          <span className="rounded-md border border-fd-border px-1.5 py-0.5 text-fd-muted-foreground">
                            a bot: {id.bot}
                          </span>
                        )}
                        {!id.bot && !id.mailmap && sorted && group.identities.length === 1 && (
                          <span className="rounded-md border border-fd-border px-1.5 py-0.5 text-fd-muted-foreground">
                            no bot&apos;s word on its own: a person
                          </span>
                        )}
                        {id.person && counted && (
                          <span className="rounded-full bg-brand px-2 py-0.5 font-medium text-white">
                            → {id.person}
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs">
          <span>{identities.length} identities</span>
          <span className={cn('transition-opacity duration-300', sorted ? 'opacity-100' : 'opacity-0')}>
            · {identities.filter((i) => i.bot).length} bot
          </span>
          <span
            className={cn(
              'font-semibold text-brand-ink transition-opacity duration-300',
              counted ? 'opacity-100' : 'opacity-0',
            )}
          >
            · {people.length} people
          </span>
        </p>
      </div>
      <figcaption className="border-t border-fd-border bg-fd-muted/50 px-5 py-3 text-xs text-fd-muted-foreground">
        The authors of a history&apos;s commits, as git prints them, become people: <code>.mailmap</code> applied, bots
        left out, then one person per name or address they share. Each is shown under the name of their latest commit.
        The names are made up.
      </figcaption>
    </figure>
  );
}
