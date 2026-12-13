import { ArrowDown, ArrowRight, Check, Database, FileCode2, GitBranch, Search } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { Reveal } from '@/components/reveal';
import { cn } from '@/lib/cn';

/** A figure of a post: a card that rises into place when it is scrolled to, its caption under it. */
export function Figure({ caption, children }: { caption: ReactNode; children: ReactNode }) {
  return (
    <Reveal className="not-prose my-10">
      <figure className="overflow-hidden rounded-xl border border-fd-border bg-fd-card">
        <div className="p-5 sm:p-6">{children}</div>
        <figcaption className="border-t border-fd-border bg-fd-muted/50 px-5 py-3 text-xs text-fd-muted-foreground">
          {caption}
        </figcaption>
      </figure>
    </Reveal>
  );
}

const stages = [
  { icon: Search, title: 'Query', body: <code>println!</code> },
  { icon: FileCode2, title: 'Trigrams', body: <code>pri rin int ntl tln ln!</code> },
  { icon: Database, title: 'Index', body: 'files that hold all six' },
  { icon: GitBranch, title: 'Git', body: 'read each blob by its id' },
  { icon: Check, title: 'Lines', body: 'the regex checks every line' },
];

/** The path of a search: the index narrows the files, git and a regular expression give the answer. */
export function SearchPipeline() {
  return (
    <Figure caption="The index only says which files could match. Reading them from git says which lines do.">
      <ol className="grid gap-2 sm:grid-cols-5 sm:gap-0">
        {stages.map(({ icon: Icon, title, body }, i) => (
          <li key={title} className="flex flex-col items-center gap-2 sm:flex-row sm:items-stretch">
            <div
              className={cn(
                'flex w-full flex-1 flex-col items-center rounded-lg border px-3 py-4 text-center',
                i < 3 ? 'border-fd-border bg-fd-background' : 'border-brand/40 bg-brand-soft/60',
              )}
            >
              <span
                className={cn(
                  'mb-2 flex size-8 items-center justify-center rounded-md',
                  i < 3 ? 'bg-fd-muted text-fd-muted-foreground' : 'bg-brand text-white',
                )}
              >
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="text-sm font-semibold">{title}</span>
              <span className="mt-1 font-mono text-[11px] leading-snug text-fd-muted-foreground">{body}</span>
            </div>
            {i < stages.length - 1 && (
              <>
                <ArrowDown className="size-4 shrink-0 text-fd-muted-foreground sm:hidden" aria-hidden />
                <ArrowRight className="mx-1 hidden size-4 shrink-0 self-center text-fd-muted-foreground sm:block" />
              </>
            )}
          </li>
        ))}
      </ol>
      <div className="mt-4 hidden grid-cols-5 gap-3 text-center font-mono text-[11px] tracking-wider uppercase sm:grid">
        <span className="col-span-3 border-t-2 border-fd-border pt-2 text-fd-muted-foreground">
          tantivy · cheap, may say yes for nothing
        </span>
        <span className="col-span-2 border-t-2 border-brand pt-2 text-brand-ink">git · exact</span>
      </div>
    </Figure>
  );
}

const files = Array.from({ length: 12 }, (_, i) => i + 1);
/** Which of the twelve files hold each trigram: only 4 and 9 hold them all. */
const postings: [string, number[]][] = [
  ['pri', [1, 2, 4, 5, 7, 9, 11]],
  ['rin', [2, 4, 6, 7, 9, 10, 12]],
  ['int', [1, 3, 4, 5, 6, 8, 9, 10, 11, 12]],
  ['ntl', [4, 7, 9, 12]],
  ['tln', [2, 4, 9, 12]],
  ['ln!', [4, 5, 9]],
];
const matches = files.filter((file) => postings.every(([, list]) => list.includes(file)));

/** The lists of files of each trigram of `println!`, and the files in all of them. */
export function PostingLists() {
  const row = 'grid grid-cols-[3.5rem_repeat(12,minmax(0,1fr))] items-center gap-1';

  return (
    <Figure caption="One row per trigram: the files that hold it. A file is read from git only when it is in every row, here files 4 and 9 out of 12.">
      <div className="space-y-1 font-mono text-xs">
        <div className={cn(row, 'text-[10px] text-fd-muted-foreground')}>
          <span>file</span>
          {files.map((file) => (
            <span key={file} className="text-center">
              {file}
            </span>
          ))}
        </div>
        {postings.map(([gram, list], r) => (
          <div key={gram} className={row}>
            <code className="text-fd-foreground">{gram}</code>
            {files.map((file) => (
              <span
                key={file}
                className={cn(
                  'posting-cell h-5 rounded-sm',
                  list.includes(file)
                    ? matches.includes(file)
                      ? 'bg-brand'
                      : 'bg-fd-muted-foreground/35'
                    : 'bg-fd-muted',
                )}
                style={{ '--cell-delay': `${r * 120}ms` } as CSSProperties}
              />
            ))}
          </div>
        ))}
        <div className={cn(row, 'border-t border-fd-border pt-2')}>
          <span className="font-sans text-[11px] font-semibold text-brand-ink">all six</span>
          {files.map((file) => (
            <span
              key={file}
              className={cn(
                'posting-cell flex h-6 items-center justify-center rounded-sm text-[10px]',
                matches.includes(file) ? 'bg-brand font-semibold text-white' : 'text-fd-muted-foreground/50',
              )}
              style={{ '--cell-delay': `${postings.length * 120 + 200}ms` } as CSSProperties}
            >
              {matches.includes(file) ? file : '·'}
            </span>
          ))}
        </div>
      </div>
    </Figure>
  );
}

const changes: { path: string; status: 'modified' | 'added' | 'deleted' | 'unchanged'; action: string }[] = [
  { path: 'src/main.rs', status: 'modified', action: 'replaced' },
  { path: 'src/search.rs', status: 'added', action: 'added' },
  { path: 'src/legacy.rs', status: 'deleted', action: 'removed' },
  { path: 'README.md', status: 'unchanged', action: 'not read' },
  { path: 'src/lib.rs', status: 'unchanged', action: 'not read' },
];

const badge = {
  modified: 'bg-brand-soft text-brand-ink',
  added: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
  deleted: 'bg-red-500/15 text-red-700 dark:text-red-400',
  unchanged: 'bg-fd-muted text-fd-muted-foreground',
};

/** What a push costs the index: the files that changed between the commit it holds and the new head. */
export function IncrementalIndex() {
  return (
    <Figure caption="After a push, the index job writes the difference between the commit the index holds and the new head. Files that did not change are not read.">
      <div className="mb-5 flex flex-wrap items-center justify-center gap-3 font-mono text-xs">
        <span className="rounded-md border border-fd-border bg-fd-background px-3 py-1.5">
          held <span className="text-fd-muted-foreground">3f9a1c0</span>
        </span>
        <span className="flex items-center gap-1 text-fd-muted-foreground">
          diff <ArrowRight className="size-3.5" aria-hidden />
        </span>
        <span className="rounded-md border border-brand/50 bg-brand-soft px-3 py-1.5 text-brand-ink">
          head <span className="opacity-70">b81e44d</span>
        </span>
      </div>
      <ul className="divide-y divide-fd-border rounded-lg border border-fd-border text-sm">
        {changes.map(({ path, status, action }) => (
          <li
            key={path}
            className={cn('flex items-center gap-3 px-4 py-2', status === 'unchanged' && 'text-fd-muted-foreground')}
          >
            <code className="min-w-0 flex-1 truncate font-mono text-xs">{path}</code>
            <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium', badge[status])}>{status}</span>
            <span className="w-16 text-right text-xs">{action}</span>
          </li>
        ))}
      </ul>
    </Figure>
  );
}

type Timing = { label: ReactNode; p50: number; p95: number };

/** p50 and p95 of a few searches, as bars that grow once they are scrolled to. */
export function LatencyBars({ title, rows, max }: { title: ReactNode; rows: Timing[]; max?: number }) {
  // at least 1: no rows, or only zeros, would make every width NaN or infinite
  const scale = Math.max(1, max ?? Math.max(0, ...rows.map((r) => r.p95)));

  return (
    <Figure
      caption={
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-brand" /> p50
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-brand/30" /> p95
          </span>
          <span>One client at a time, on a development machine.</span>
        </span>
      }
    >
      <p className="mb-4 text-sm font-semibold">{title}</p>
      <dl className="space-y-4">
        {rows.map((row, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: rows in their order, their label may be an element
          <div key={i} className="grid gap-1.5 sm:grid-cols-[minmax(0,14rem)_1fr] sm:items-center sm:gap-4">
            <dt className="min-w-0 text-sm text-fd-muted-foreground">{row.label}</dt>
            <dd className="flex items-center gap-3">
              <span className="relative h-3 flex-1 overflow-hidden rounded-full bg-fd-muted">
                <span
                  className="bar-fill absolute inset-y-0 left-0 rounded-full bg-brand/30"
                  style={{ width: `${(row.p95 / scale) * 100}%`, '--bar-delay': `${i * 120}ms` } as CSSProperties}
                />
                <span
                  className="bar-fill absolute inset-y-0 left-0 rounded-full bg-brand"
                  style={{ width: `${(row.p50 / scale) * 100}%`, '--bar-delay': `${i * 120}ms` } as CSSProperties}
                />
              </span>
              <span className="w-24 shrink-0 text-right font-mono text-xs tabular-nums">
                <span className="font-semibold text-brand-ink">{row.p50}</span>
                <span className="text-fd-muted-foreground"> / {row.p95} ms</span>
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </Figure>
  );
}
