import { HandHeart, Users } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { Figure } from '@/components/blog/diagrams';
import { cn } from '@/lib/cn';

function Avatar({ name, group }: { name: string; group?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
        group ? 'border border-dashed border-fd-muted-foreground/60 text-fd-muted-foreground' : 'bg-fd-muted',
      )}
    >
      {group ? '@' : name[0].toUpperCase()}
    </span>
  );
}

function Declared() {
  return (
    <span className="rounded border border-fd-border px-1 py-px text-[10px] font-medium text-fd-muted-foreground">
      declared
    </span>
  );
}

/** Where each line of the panel comes from. */
function Source({ children }: { children: ReactNode }) {
  return (
    <span className="basis-full pl-10 text-[11px] text-brand-ink sm:basis-auto sm:max-w-44 sm:pl-0 sm:text-right">
      {children}
    </span>
  );
}

/** The Smart View's "People to ask" of the test repository's Front block, as ada sees it. */
export function PeoplePanel() {
  return (
    <Figure caption="The Front block of the test repository, as ada sees it, a reviewer added. Who is named for it comes first, then who changed it, then who only reviewed it. The numbers say where each name comes from; ordering the list is all they do.">
      <div className="overflow-hidden rounded-lg border border-fd-border bg-fd-background">
        <p className="flex items-center gap-2 border-b border-fd-border px-4 py-2.5">
          <Users className="size-4 text-fd-muted-foreground" aria-hidden />
          <span className="text-sm font-semibold">People to ask</span>
          <span className="rounded-full bg-fd-muted px-1.5 font-mono text-[11px] text-fd-muted-foreground">3</span>
        </p>
        <ul className="divide-y divide-fd-border px-2">
          <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-2.5">
            <Avatar name="Ada" />
            <span className="min-w-0 grow">
              <span className="flex items-center gap-1.5 text-sm font-medium">
                Ada <Declared />
              </span>
              <span className="block text-[11px] text-fd-muted-foreground">
                2 commits · 3 days ago ·{' '}
                <span className="font-medium text-brand-ink underline underline-offset-2">Leave me out</span>
              </span>
            </span>
            <Source>a referent in assay.toml, who changed it too</Source>
          </li>
          <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-2.5">
            <Avatar name="front" group />
            <span className="min-w-0 grow">
              <span className="flex items-center gap-1.5 text-sm font-medium">
                <span className="font-mono">@front</span> <Declared />
              </span>
            </span>
            <Source>a group, in CODEOWNERS</Source>
          </li>
          <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-2.5">
            <Avatar name="carol" />
            <span className="min-w-0 grow">
              <span className="block text-sm font-medium">carol</span>
              <span className="block text-[11px] text-fd-muted-foreground">2 reviews · last week</span>
            </span>
            <Source>merged merge requests she reviewed</Source>
          </li>
        </ul>
        <p className="border-t border-fd-border px-4 py-2 text-[11px] text-fd-muted-foreground">
          From the commits and reviews of the last 365 days.
        </p>
      </div>
    </Figure>
  );
}

/** Three blocks of Forgust's map at 0.12.0: each person's commits to it within the year. */
const known: { block: string; people: [string, number][] }[] = [
  {
    block: 'forgust-web',
    people: [
      ['maintainer A', 65],
      ['maintainer B', 26],
      ['someone else', 1],
    ],
  },
  {
    block: 'forgust-db',
    people: [
      ['maintainer A', 37],
      ['maintainer B', 11],
      ['someone else', 1],
    ],
  },
  {
    block: 'forgust-server',
    people: [
      ['maintainer A', 71],
      ['maintainer B', 18],
      ['someone else', 2],
    ],
  },
];

/** Whether `commits` of `total` count in the bus factor: a fifth of them or more, as assay counts it. */
const counts = (commits: number, total: number) => commits * 5 >= total;

/** Each person's share of a block's commits against a fifth of them: who counts in its bus factor. */
export function BusFactor() {
  return (
    <Figure
      caption={
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-brand" /> a fifth of its commits or more: counted
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 border-l-2 border-dashed border-fd-foreground/50" /> a fifth
          </span>
          <span>Three blocks of Forgust&apos;s map at 0.12.0, from a year of commits.</span>
        </span>
      }
    >
      <div className="space-y-7">
        {known.map(({ block, people }, g) => {
          const total = people.reduce((sum, [, n]) => sum + n, 0);
          const factor = people.filter(([, n]) => counts(n, total)).length;

          return (
            <div key={block}>
              <p className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                <span className="font-mono font-semibold">{block}</span>
                <span
                  className={cn(
                    'font-mono text-xs',
                    factor === 1 ? 'font-semibold text-brand-ink' : 'text-fd-muted-foreground',
                  )}
                >
                  {total} commits · bus factor {factor}
                </span>
              </p>
              <dl className="space-y-1.5">
                {people.map(([name, n], i) => {
                  const counted = counts(n, total);

                  return (
                    <div
                      key={name}
                      className="grid grid-cols-[6.5rem_1fr_5.5rem] items-center gap-3 sm:grid-cols-[8rem_1fr_6rem]"
                    >
                      <dt className={cn('truncate text-xs', counted ? 'font-medium' : 'text-fd-muted-foreground')}>
                        {name}
                      </dt>
                      <dd className="relative h-3 rounded-full bg-fd-muted">
                        <span className="absolute inset-0 overflow-hidden rounded-full">
                          <span
                            className={cn(
                              'bar-fill absolute inset-y-0 left-0 rounded-full',
                              counted ? 'bg-brand' : 'bg-fd-muted-foreground/35',
                            )}
                            style={
                              {
                                width: `${(n / total) * 100}%`,
                                '--bar-delay': `${g * 300 + i * 90}ms`,
                              } as CSSProperties
                            }
                          />
                        </span>
                        <span
                          aria-hidden
                          className="absolute -inset-y-1 left-1/5 border-l-2 border-dashed border-fd-foreground/50"
                        />
                      </dd>
                      <dd className="text-right font-mono text-xs text-fd-muted-foreground tabular-nums">
                        {n} · {((n / total) * 100).toFixed(1)}%
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          );
        })}
      </div>
    </Figure>
  );
}

/** Forgust's own list at 0.12.0: the blocks one person knows, with no one else named, most depended on first. */
const toShare: { block: string; who: string; commits: number; reach: number }[] = [
  { block: 'forgust-runner-protocol', who: 'maintainer A', commits: 5, reach: 8 },
  { block: 'forgust-db-migrations', who: 'maintainer A', commits: 30, reach: 5 },
  { block: 'forgust-server', who: 'maintainer A', commits: 71, reach: 3 },
  { block: 'CI', who: 'maintainer A', commits: 11, reach: 0 },
];

/** The Smart View's "To share" list, as Forgust's own map gives it. */
export function ToShare() {
  return (
    <Figure caption="The To share list of Forgust's map at 0.12.0: blocks with five commits or more in the year, a fifth of them or more by one person only, and no one else named for them. What depends on them, directly or through others, orders them: it ranks blocks, never people.">
      <div className="overflow-hidden rounded-lg border border-fd-border bg-fd-background">
        <p className="flex items-center gap-2 border-b border-fd-border px-4 py-2.5">
          <HandHeart className="size-4 text-brand-ink" aria-hidden />
          <span className="text-sm font-semibold">To share</span>
        </p>
        <p className="px-4 pt-3 text-xs text-fd-muted-foreground">
          Blocks only one person knows, and no one else is named for: what most depends on them first. A second person
          who knows them makes them safer to change.
        </p>
        <ul className="divide-y divide-fd-border px-2 py-2">
          {toShare.map(({ block, who, commits, reach }, i) => (
            <li
              key={block}
              className="reveal-cell flex flex-wrap items-center gap-x-3 gap-y-1.5 px-2 py-2"
              style={{ '--cell-delay': `${i * 90}ms` } as CSSProperties}
            >
              <span className="min-w-0 grow">
                <span className="block truncate font-mono text-xs font-semibold">{block}</span>
                <span className="block text-[11px] text-fd-muted-foreground">
                  {who} · {commits} commits · {reach ? `${reach} blocks depend on it` : 'nothing depends on it'}
                </span>
              </span>
              <span className="flex gap-1.5">
                <span className="rounded-md border border-fd-border px-2.5 py-0.5 text-[11px] font-medium">
                  I know it
                </span>
                <span className="rounded-md border border-fd-border px-2.5 py-0.5 text-[11px] font-medium">
                  Open an issue
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Figure>
  );
}

/** The test repository's assay.toml once ada left herself out: each line, and whether it is new. */
const optedOut: [string, boolean][] = [
  ['version = 1', false],
  ['', false],
  ['[blocks.web]', false],
  ['name = "Front"', false],
  ['referents = ["@ada"]', false],
  ['jobs = ["e2e-*", "web-release"]', false],
  ['', false],
  ['…', false],
  ['', true],
  ['[people]', true],
  ['exclude = ["Ada"]', true],
];

/** What "Leave me out" writes: assay.toml in the editor, the line added, and the commit message. */
export function LeaveMeOut() {
  return (
    <Figure caption="Leave me out opens assay.toml in the editor, the line written in and the commit message too: it is committed on the branch, or on a new one with a merge request, like any change. One name is enough, and every identity of hers goes.">
      <div className="overflow-hidden rounded-lg border border-fd-border bg-fd-background">
        <p className="border-b border-fd-border bg-fd-muted/50 px-3 py-1.5 font-mono text-[11px] font-semibold">
          assay.toml
        </p>
        <pre className="overflow-x-auto py-2 font-mono text-xs leading-relaxed">
          {optedOut.map(([line, added], i) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: the lines of a fixed file
              key={i}
              className={cn('block px-3', added ? 'bg-brand-soft text-brand-ink' : 'text-fd-muted-foreground')}
            >
              <span aria-hidden className="mr-3 inline-block w-3 select-none text-fd-muted-foreground/60">
                {added ? '+' : ''}
              </span>
              {line || ' '}
            </span>
          ))}
        </pre>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-fd-border px-3 py-2.5">
          <span className="text-[11px] text-fd-muted-foreground">Commit message</span>
          <span className="min-w-0 grow rounded-md border border-fd-border px-2 py-1 font-mono text-xs">
            Smart View: leave Ada out of the people to ask
          </span>
        </div>
      </div>
    </Figure>
  );
}
