import { ArrowRight, Ban, Check, File, FileStack, type LucideIcon, ShieldCheck, Skull, X } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { Figure } from '@/components/blog/diagrams';
import { cn } from '@/lib/cn';

const delay = (i: number, step = 110) => ({ '--cell-delay': `${i * step}ms` }) as CSSProperties;

const label = 'font-mono text-[11px] tracking-wider uppercase';

const releases: { version: string; date: string; says: string; planned?: boolean }[] = [
  { version: '2.29', date: 'October 2020', says: 'SHA-256 repositories, as an experiment' },
  { version: '2.42', date: 'August 2023', says: 'SHA-256 is no longer called a curiosity' },
  { version: '2.45', date: 'April 2024', says: 'reftable, for those who ask' },
  { version: '2.52', date: 'November 2025', says: 'Rust, optional, in the build' },
  { version: '2.98', date: 'December 2026', says: 'the numbers jump, as a signal' },
  { version: '2.99', date: 'April 2027', says: 'the last of Git 2, supported for longer', planned: true },
  { version: '3.0', date: 'April 2027', says: 'the new defaults', planned: true },
];

/** The releases of Git that lead to 3.0, down a line. */
export function Git3Timeline() {
  return (
    <Figure caption="Each new default of 3.0 was an option first. Dashed: planned, as LWN reports it. Git's own documentation gives no date.">
      <ol>
        {releases.map(({ version, date, says, planned }, i) => (
          <li key={version} className="reveal-cell flex gap-4" style={delay(i)}>
            <span aria-hidden className="relative flex w-4 shrink-0 justify-center">
              {i < releases.length - 1 && (
                <span
                  className={cn(
                    'absolute top-3 -bottom-3 border-l-2 border-brand',
                    releases[i + 1].planned && 'border-dashed border-brand/50',
                  )}
                />
              )}
              <span
                className={cn(
                  'relative mt-1.5 size-3.5 rounded-full border-2 border-brand',
                  planned ? 'border-dashed bg-fd-card' : 'bg-brand',
                )}
              />
            </span>
            <span className="grid flex-1 gap-x-4 pb-4 sm:grid-cols-[3.5rem_8.5rem_1fr] sm:items-baseline">
              <span className="font-display text-lg font-bold text-brand-ink">{version}</span>
              <span className="font-mono text-xs text-fd-muted-foreground">{date}</span>
              <span className="text-sm">{says}</span>
            </span>
          </li>
        ))}
      </ol>
    </Figure>
  );
}

/** `git hash-object` of a file that holds `hello` and a line break, in a repository of each kind. */
const hashes = [
  { name: 'SHA-1', id: 'ce013625030ba8dba906f756967f9e9ca394464a' },
  { name: 'SHA-256', id: '2cf8d83d9ee29543b34a87727421fdecb7e3f3a183d337639025de576db9ebb4' },
];

/** The same file in a SHA-1 and in a SHA-256 repository: two ids, and nothing passes between them. */
export function HashWall() {
  return (
    <Figure caption="One file that says “hello”, in two repositories. Git can't tell that it is the same one, so it refuses to fetch or push between them.">
      <div className="grid items-stretch gap-3 sm:grid-cols-[1fr_auto_1fr]">
        {hashes.map(({ name, id }, i) => (
          <div
            key={name}
            className={cn(
              'min-w-0 rounded-lg border p-4',
              i === 0 ? 'border-fd-border bg-fd-background' : 'order-3 border-brand/40 bg-brand-soft/60',
            )}
          >
            <p className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold">{name}</span>
              <span className="font-mono text-[11px] text-fd-muted-foreground">{id.length} characters</span>
            </p>
            <p className="mt-3 flex items-center gap-1.5 font-mono text-xs text-fd-muted-foreground">
              <File className="size-3.5" aria-hidden /> hello.txt
            </p>
            <p className={cn('mt-2 font-mono text-xs leading-relaxed break-all', i === 1 && 'text-brand-ink')}>{id}</p>
          </div>
        ))}
        <div className="order-2 flex items-center justify-center gap-2 sm:w-24 sm:flex-col">
          <span aria-hidden className="h-0.5 flex-1 bg-fd-border sm:h-auto sm:w-0.5" />
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-red-500/15 text-red-700 dark:text-red-400">
            <Ban className="size-4" aria-hidden />
          </span>
          <span className="text-center font-mono text-[11px] text-fd-muted-foreground">no fetch, no push</span>
          <span aria-hidden className="h-0.5 flex-1 bg-fd-border sm:h-auto sm:w-0.5" />
        </div>
      </div>
    </Figure>
  );
}

type Line = { text: string; note?: string; tone?: 'gone' | 'new' | 'rewritten' };

const storages: { name: string; icon: LucideIcon; lines: Line[]; cost: string }[] = [
  {
    name: 'files',
    icon: File,
    lines: [
      { text: 'refs/heads/main' },
      { text: 'refs/heads/feat' },
      { text: 'packed-refs', note: 'rewritten', tone: 'rewritten' },
      { text: '  v1.0' },
      { text: '  old', note: 'deleted', tone: 'gone' },
      { text: '  v1.1' },
    ],
    cost: 'The whole file is written again, without one line.',
  },
  {
    name: 'reftable',
    icon: FileStack,
    lines: [
      { text: 'reftable/tables.list' },
      { text: 'reftable/0x01-0x08.ref', note: 'not touched' },
      { text: '  feat, main, old, v1.0, v1.1' },
      { text: 'reftable/0x09-0x09.ref', note: 'added', tone: 'new' },
      { text: '  old: deleted', tone: 'new' },
    ],
    cost: 'A small table is added. Git merges them as they pile up.',
  },
];

const lineTone = {
  gone: 'text-red-700 line-through dark:text-red-400',
  new: 'text-brand-ink',
  rewritten: 'text-red-700 dark:text-red-400',
};

/** What deleting the branch `old` writes, with each storage of references. */
export function RefStorages() {
  return (
    <Figure caption="What is written to delete the branch “old”, once packed. The names of the tables are shortened.">
      <div className="grid gap-4 sm:grid-cols-2">
        {storages.map(({ name, icon: Icon, lines, cost }, s) => (
          <div
            key={name}
            className={cn(
              'flex min-w-0 flex-col rounded-lg border p-4',
              s === 0 ? 'border-fd-border bg-fd-background' : 'border-brand/40 bg-brand-soft/60',
            )}
          >
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Icon className={cn('size-4', s === 0 ? 'text-fd-muted-foreground' : 'text-brand-ink')} aria-hidden />
              {name}
            </p>
            <ul className="space-y-1 font-mono text-xs">
              {lines.map(({ text, note, tone }, i) => (
                <li key={text} className="reveal-cell flex justify-between gap-2" style={delay(i)}>
                  <span className={cn('min-w-0 truncate', text.startsWith(' ') && 'pl-4', tone && lineTone[tone])}>
                    {text.trim()}
                  </span>
                  {note && <span className="shrink-0 text-[11px] text-fd-muted-foreground">{note}</span>}
                </li>
              ))}
            </ul>
            <p className="mt-auto pt-4 text-xs text-fd-muted-foreground">{cost}</p>
          </div>
        ))}
      </div>
    </Figure>
  );
}

const trap: { title: string; body: ReactNode }[] = [
  { title: 'You clone', body: 'a project, with a folder made to look like a bare repository' },
  {
    title: 'You enter it',
    body: (
      <>
        <code>cd docs/assets</code>
      </>
    ),
  },
  {
    title: 'Your prompt asks',
    body: (
      <>
        <code>git status</code>, for the branch's name
      </>
    ),
  },
];

const ends = [
  { version: 'Git 2', icon: Skull, says: 'uses the folder, and runs the program its configuration names', bad: true },
  { version: 'Git 3', icon: ShieldCheck, says: 'refuses a bare repository that nobody named', bad: false },
];

/** How a bare repository hidden in a clone runs a program, and where Git 3 stops it. */
export function BareTrap() {
  return (
    <Figure caption="Nobody typed a Git command: the shell did, to draw its prompt.">
      <ol className="grid gap-2 sm:grid-cols-3">
        {trap.map(({ title, body }, i) => (
          <li
            key={title}
            className="reveal-cell rounded-lg border border-fd-border bg-fd-background p-3"
            style={delay(i)}
          >
            <p className="flex items-center gap-2 text-sm font-semibold">
              <span className="flex size-5 items-center justify-center rounded-full bg-fd-muted font-mono text-[11px]">
                {i + 1}
              </span>
              {title}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-fd-muted-foreground">{body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {ends.map(({ version, icon: Icon, says, bad }) => (
          <div
            key={version}
            className={cn(
              'flex items-start gap-3 rounded-lg border p-3',
              bad ? 'border-red-500/30 bg-red-500/10' : 'border-brand/40 bg-brand-soft/60',
            )}
          >
            <Icon
              className={cn('mt-0.5 size-4 shrink-0', bad ? 'text-red-700 dark:text-red-400' : 'text-brand-ink')}
              aria-hidden
            />
            <p className="text-xs leading-relaxed">
              <span className="block text-sm font-semibold">{version}</span>
              {says}
            </p>
          </div>
        ))}
      </div>
    </Figure>
  );
}

const checkouts = [
  { git: 'Git 2', makes: 'SHA-1', ok: true, says: 'the commit is fetched' },
  { git: 'Git 3', makes: 'SHA-256', ok: false, says: 'mismatched algorithms' },
];

/** The two commands of a CI checkout of a SHA-1 project, with the Git of today and with Git 3. */
export function InitThenFetch() {
  return (
    <Figure caption="The checkout of a SHA-1 project. The commands are the same: only the Git of the job's image changed.">
      <div className={cn('mb-2 hidden grid-cols-[4.5rem_1fr_1rem_1fr] gap-3 text-fd-muted-foreground sm:grid', label)}>
        <span />
        <span>git init</span>
        <span />
        <span>git fetch</span>
      </div>
      <div className="space-y-3">
        {checkouts.map(({ git, makes, ok, says }) => (
          <div key={git} className="grid items-center gap-2 sm:grid-cols-[4.5rem_1fr_1rem_1fr] sm:gap-3">
            <span className="text-sm font-semibold">{git}</span>
            <span className="rounded-md border border-fd-border bg-fd-background px-3 py-2 text-xs">
              an empty <span className="font-mono font-semibold">{makes}</span> repository
            </span>
            <ArrowRight className="hidden size-4 text-fd-muted-foreground sm:block" aria-hidden />
            <span
              className={cn(
                'flex items-center gap-2 rounded-md border px-3 py-2 text-xs',
                ok ? 'border-brand/40 bg-brand-soft/60' : 'border-red-500/30 bg-red-500/10',
              )}
            >
              {ok ? (
                <Check className="size-3.5 shrink-0 text-brand-ink" aria-hidden />
              ) : (
                <X className="size-3.5 shrink-0 text-red-700 dark:text-red-400" aria-hidden />
              )}
              {says}
            </span>
          </div>
        ))}
      </div>
    </Figure>
  );
}

const steps = [
  { when: 'Git 3.0 is out, and our tests pass on it', does: 'It replaces Git 2.98 in the image of Forgust' },
  { when: 'Forgust runs on Git 3', does: 'New projects use reftable by default' },
  { when: 'The tools around a project can follow', does: 'New projects use SHA-256 by default' },
];

/** What Forgust does after Git 3.0, and what each step waits for. */
export function ForgustSteps() {
  return (
    <Figure caption="Steps, not dates: each one waits for its condition. The defaults are for new projects only.">
      <div className={cn('mb-3 hidden grid-cols-[1.75rem_1fr_1rem_1fr] gap-3 text-fd-muted-foreground sm:grid', label)}>
        <span />
        <span>When</span>
        <span />
        <span>Then</span>
      </div>
      <ol className="space-y-4 sm:space-y-3">
        {steps.map(({ when, does }, i) => (
          <li
            key={does}
            className="reveal-cell grid grid-cols-[1.75rem_1fr] items-center gap-x-3 gap-y-2 sm:grid-cols-[1.75rem_1fr_1rem_1fr]"
            style={delay(i)}
          >
            <span className="flex size-7 items-center justify-center rounded-full border-2 border-dashed border-brand font-mono text-xs font-semibold text-brand-ink">
              {i + 1}
            </span>
            <span className="text-sm text-fd-muted-foreground">{when}</span>
            <ArrowRight className="hidden size-4 text-fd-muted-foreground sm:block" aria-hidden />
            <span className="col-start-2 rounded-md border border-brand/40 bg-brand-soft/60 px-3 py-2 text-sm font-medium sm:col-start-auto">
              {does}
            </span>
          </li>
        ))}
      </ol>
    </Figure>
  );
}
