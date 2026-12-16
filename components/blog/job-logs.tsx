import { Archive, ArrowDown, ArrowRight, Database, HardDrive, ScrollText, Server } from 'lucide-react';
import { type CSSProperties, Fragment, type ReactNode } from 'react';
import { Figure } from '@/components/blog/diagrams';
import { formatNumber, formatSize, frames, framesSize, tableSize } from '@/components/blog/example-log';
import { cn } from '@/lib/cn';

// a number and its unit on one line
const lifecycle = [
  { icon: Server, title: 'Runner', body: 'sends the log as it runs' },
  { icon: Database, title: 'Postgres', body: 'a row per update' },
  { icon: Archive, title: 'zstd -9', body: 'once, when the job ends' },
  { icon: HardDrive, title: 'Blob store', body: 'frames of 1 MiB, a table' },
  { icon: ScrollText, title: 'Log page', body: 'reads 1 MiB at a time' },
];

/** The path of a job's log: rows in Postgres while the job runs, compressed into the blob store once it ends. */
export function LogLifecycle() {
  return (
    <Figure caption="While its job runs, a log is rows in Postgres, only ever added to. Once the job ends, it is compressed once, and each read after that takes only the frames it needs.">
      <ol className="grid gap-2 sm:grid-cols-5 sm:gap-0">
        {lifecycle.map(({ icon: Icon, title, body }, i) => (
          <li key={title} className="flex flex-col items-center gap-2 sm:flex-row sm:items-stretch">
            <div
              className={cn(
                'flex w-full flex-1 flex-col items-center rounded-lg border px-3 py-4 text-center',
                i < 2 ? 'border-fd-border bg-fd-background' : 'border-brand/40 bg-brand-soft/60',
              )}
            >
              <span
                className={cn(
                  'mb-2 flex size-8 items-center justify-center rounded-md',
                  i < 2 ? 'bg-fd-muted text-fd-muted-foreground' : 'bg-brand text-white',
                )}
              >
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="text-sm font-semibold">{title}</span>
              <span className="mt-1 font-mono text-[11px] leading-snug text-fd-muted-foreground">{body}</span>
            </div>
            {i < lifecycle.length - 1 && (
              <>
                <ArrowDown className="size-4 shrink-0 text-fd-muted-foreground sm:hidden" aria-hidden />
                <ArrowRight
                  className="mx-1 hidden size-4 shrink-0 self-center text-fd-muted-foreground sm:block"
                  aria-hidden
                />
              </>
            )}
          </li>
        ))}
      </ol>
      <div className="mt-4 hidden grid-cols-5 gap-3 text-center font-mono text-[11px] tracking-wider uppercase sm:grid">
        <span className="col-span-2 border-t-2 border-fd-border pt-2 text-fd-muted-foreground">
          while it runs · appended
        </span>
        <span className="col-span-3 border-t-2 border-brand pt-2 text-brand-ink">once it ends · compressed, kept</span>
      </div>
    </Figure>
  );
}

const methods = [
  'gzip -6',
  'zstd -3',
  'zstd -9, in one piece',
  'zstd -9, frames of 256 KiB',
  'zstd -9, frames of 1 MiB',
];
/** What Forgust stores a log with: the last of `methods`. */
const stored = methods.length - 1;
/** The longest bar: the best ratio measured, a little under. */
const ratioScale = 17;

/** The two logs measured, as the Forgust runner wrote them: their size over their stored size, in the order of `methods`. */
const measured: { log: ReactNode; size: string; ratios: number[] }[] = [
  {
    log: (
      <>
        A verbose <code>cargo build</code> of forgust-server
      </>
    ),
    size: '2.2 MiB',
    ratios: [7.7, 13.3, 16.9, 10.6, 14.1],
  },
  {
    log: (
      <>
        A <code>vite build</code> of the web UI
      </>
    ),
    size: '49 KiB',
    ratios: [5.3, 5.3, 5.6, 5.6, 5.6],
  },
];

/** How many times smaller two real job logs are stored, by method, as bars that grow once they are scrolled to. */
export function CompressionBars() {
  return (
    <Figure
      caption={
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-brand" /> how Forgust stores them
          </span>
          <span>
            Each log&apos;s size over its stored size: the longer the bar, the smaller the file. Real job logs from the
            Forgust runner, timestamps included.
          </span>
        </span>
      }
    >
      <div className="space-y-8">
        {measured.map(({ log, size, ratios }, g) => (
          <div key={size}>
            <p className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span className="font-semibold">{log}</span>
              <span className="font-mono text-xs text-fd-muted-foreground">{size}</span>
            </p>
            <dl className="space-y-2.5">
              {methods.map((method, i) => (
                <div key={method} className="grid gap-1 sm:grid-cols-[minmax(0,13rem)_1fr] sm:items-center sm:gap-4">
                  <dt
                    className={cn(
                      'min-w-0 font-mono text-xs',
                      i === stored ? 'font-semibold text-brand-ink' : 'text-fd-muted-foreground',
                    )}
                  >
                    {method}
                  </dt>
                  <dd className="flex items-center gap-3">
                    <span className="relative h-3 flex-1 overflow-hidden rounded-full bg-fd-muted">
                      <span
                        className={cn(
                          'bar-fill absolute inset-y-0 left-0 rounded-full',
                          i === stored ? 'bg-brand' : 'bg-fd-muted-foreground/35',
                        )}
                        style={
                          {
                            width: `${(ratios[i] / ratioScale) * 100}%`,
                            '--bar-delay': `${g * 450 + i * 90}ms`,
                          } as CSSProperties
                        }
                      />
                    </span>
                    <span
                      className={cn(
                        'w-12 shrink-0 text-right font-mono text-xs tabular-nums',
                        i === stored ? 'font-semibold text-brand-ink' : 'text-fd-muted-foreground',
                      )}
                    >
                      {ratios[i].toFixed(1)}×
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </Figure>
  );
}

/** A number as the file holds it: 4 bytes, the least significant first. */
function le32(value: number): string[] {
  return [0, 8, 16, 24].map((shift) => ((value >>> shift) & 0xff).toString(16).padStart(2, '0'));
}

type Field = 'magic' | 'compressed' | 'log' | 'plain';

const fieldTone: Record<Field, string> = {
  magic: 'bg-brand font-semibold text-white',
  compressed: 'bg-brand-soft text-brand-ink',
  log: 'bg-fd-muted text-fd-foreground',
  plain: 'text-fd-foreground',
};

/** The zstd frame's magic number, 0xFD2FB528, first in every frame. */
const ZSTD_MAGIC = 0xfd2fb528;
/** The table's: a skippable frame, which every zstd decoder passes over. */
const SKIPPABLE_MAGIC = 0x184d2a5e;
/** Last in the file: the seekable format's. */
const SEEKABLE_MAGIC = 0x8f92eab1;

const entriesAt = framesSize + 8;
const footerAt = entriesAt + 8 * frames.length;

/** The start of the file, then its table, line by line: where it is in the file, its bytes, what they say. */
const dump: { at: number | null; fields: [Field, string[]][]; note: ReactNode }[] = [
  {
    at: 0,
    fields: [
      ['magic', le32(ZSTD_MAGIC)],
      ['plain', ['…']],
    ],
    note: 'frame 1: a zstd frame starts with these',
  },
  {
    at: null,
    fields: [['plain', ['⋮']]],
    note: `frames 1 to ${frames.length}, ${formatNumber(framesSize)} bytes, one after the other`,
  },
  {
    at: framesSize,
    fields: [['magic', le32(SKIPPABLE_MAGIC)]],
    note: (
      <>
        the table: a skippable frame, which <code>zstd -d</code> passes over
      </>
    ),
  },
  { at: framesSize + 4, fields: [['plain', le32(tableSize - 8)]], note: `${tableSize - 8} bytes follow` },
  ...frames.map((frame, i) => ({
    at: entriesAt + 8 * i,
    fields: [
      ['compressed', le32(frame.compressed)],
      ['log', le32(frame.len)],
    ] as [Field, string[]][],
    note: `frame ${i + 1}: ${formatNumber(frame.compressed)} bytes for ${formatSize(frame.len)} of log`,
  })),
  { at: footerAt, fields: [['plain', le32(frames.length)]], note: `${frames.length} frames` },
  { at: footerAt + 4, fields: [['plain', ['00']]], note: 'no checksums here: each frame carries its own' },
  { at: footerAt + 5, fields: [['magic', le32(SEEKABLE_MAGIC)]], note: 'the seekable format, last' },
];

/** The bytes at the end of a compressed log: the table of its frames' sizes, which makes it seekable. */
export function SeekTable() {
  const third = frames[2];

  return (
    <Figure
      caption={
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-brand" /> magic numbers
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-brand-soft ring-1 ring-brand/40" /> compressed size
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-fd-muted ring-1 ring-fd-border" /> size in the log
          </span>
          <span>Numbers are stored least significant byte first. Offsets in the file on the left.</span>
        </span>
      }
    >
      <p className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 font-mono text-xs">
        <span className="font-semibold">ci/traces/7/1234.log.zst</span>
        <span className="text-fd-muted-foreground">
          {formatNumber(framesSize + tableSize)} bytes, the table {tableSize} of them
        </span>
      </p>
      <ol className="divide-y divide-fd-border/60 rounded-lg border border-fd-border bg-fd-background px-3 font-mono text-xs">
        {dump.map(({ at, fields, note }, i) => (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: lines of a fixed dump
            key={i}
            className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1 py-1.5 sm:grid-cols-[4.5rem_12.5rem_minmax(0,1fr)]"
          >
            <span className="text-right text-fd-muted-foreground tabular-nums">
              {at === null ? '' : formatNumber(at)}
            </span>
            <span className="flex flex-wrap gap-1.5">
              {fields.map(([field, bytes], f) => (
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: the fields of a line, in their order
                  key={f}
                  className={cn('rounded px-1 whitespace-nowrap', fieldTone[field])}
                >
                  {bytes.join(' ')}
                </span>
              ))}
            </span>
            <span className="col-start-2 font-sans text-[11px] leading-snug text-fd-muted-foreground sm:col-start-auto">
              {note}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-fd-muted-foreground">
        No offsets are stored: frame 3 starts at{' '}
        <span className="font-mono text-fd-foreground">
          {frames
            .slice(0, 2)
            .map((f) => formatNumber(f.compressed))
            .join(' + ')}{' '}
          = {formatNumber(third.at)}
        </span>
        , the sizes before it added up.
      </p>
    </Figure>
  );
}

/** A row of `ci_builds` before and after job definitions: the spec, 84% of it, leaves for a table of its own. */
export function RowSplit() {
  return (
    <Figure caption="In a development database, a job's definition made 84% of its row. A row that small is never compressed by TOAST: each job kept its own copy, as written. Now the row keeps the rest, and the id of its definition.">
      <div className="space-y-6 font-mono text-xs">
        <div>
          <p className="mb-2 font-sans text-sm">
            <span className="font-semibold">Before</span>
            <span className="text-fd-muted-foreground"> · a row of </span>
            <code>ci_builds</code>
          </p>
          <div className="flex h-10 overflow-hidden rounded-lg border border-fd-border">
            <span className="flex w-[16%] shrink-0 items-center justify-center bg-fd-muted text-fd-muted-foreground">
              16%
            </span>
            <span className="flex flex-1 items-center justify-center gap-3 border-l border-brand/40 bg-brand-soft text-brand-ink">
              <span className="font-semibold">spec</span>
              <span className="hidden opacity-80 sm:inline">steps, variables, image, cache</span>
              <span className="font-semibold">84%</span>
            </span>
          </div>
          <p className="mt-2 font-sans text-[11px] text-fd-muted-foreground">
            16%: the job&apos;s name, stage, status, times, runner…
          </p>
        </div>
        <div>
          <p className="mb-2 font-sans text-sm font-semibold">Now</p>
          <div className="flex h-10">
            <span className="flex w-[16%] shrink-0 items-center justify-center rounded-l-lg border border-fd-border bg-fd-muted text-fd-muted-foreground">
              16%
            </span>
            <span className="w-1.5 shrink-0 bg-brand" />
            <span className="flex min-w-0 flex-1 items-center justify-center gap-1.5 overflow-hidden rounded-r-lg border border-dashed border-fd-muted-foreground/40 px-2 text-fd-muted-foreground">
              <ArrowRight className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">ci_job_definitions, once</span>
            </span>
          </div>
          <p className="mt-2 pl-[16%] text-[11px] text-brand-ink">
            ↑ definition_id <span className="font-sans text-fd-muted-foreground">8 bytes</span>
          </p>
        </div>
      </div>
    </Figure>
  );
}

const jobNames = ['lint', 'test', 'build', 'deploy'];

/** Eight pipelines of a project and the definitions of their jobs, two of them after a change of the CI config. */
const pipelines: { iid: number; definitions: string[]; change?: ReactNode }[] = [
  { iid: 118, definitions: ['3f9a', 'b81e', 'c02d', '7e41'] },
  { iid: 119, definitions: ['3f9a', 'b81e', 'c02d', '7e41'] },
  { iid: 120, definitions: ['3f9a', 'b81e', 'c02d', '7e41'] },
  {
    iid: 121,
    definitions: ['3f9a', '91ac', 'c02d', '7e41'],
    change: (
      <>
        <code>test</code> gets a cache
      </>
    ),
  },
  { iid: 122, definitions: ['3f9a', '91ac', 'c02d', '7e41'] },
  { iid: 123, definitions: ['3f9a', '91ac', 'c02d', '7e41'] },
  {
    iid: 124,
    definitions: ['d4f0', '2b6e', 'a7c3', '58e9'],
    change: (
      <>
        its <code>env:</code> changes
      </>
    ),
  },
  { iid: 125, definitions: ['d4f0', '2b6e', 'a7c3', '58e9'] },
];

/** Each job of `pipelines`, and whether its definition is stored with it (the first time it is seen). */
const seen = new Set<string>();
const jobGrid = pipelines.map((pipeline) => ({
  ...pipeline,
  jobs: pipeline.definitions.map((definition) => {
    const added = !seen.has(definition);
    seen.add(definition);
    return { definition, added };
  }),
}));

/** Jobs of eight pipelines by the definition they point to: stored once, then pointed to until the config changes. */
export function DefinitionGrid() {
  const row = 'grid grid-cols-[3.5rem_repeat(4,minmax(0,1fr))] items-center gap-1.5';

  return (
    <Figure caption="Each cell is a job, named by the start of its definition's checksum. Lit, a definition stored the first time it is seen; grey, a job pointing to one stored before. The variables of a workflow's env are part of every job's definition: changing one gives every job a new one.">
      <div className="space-y-1.5 font-mono text-xs">
        <div className={cn(row, 'text-[10px] text-fd-muted-foreground')}>
          <span>pipeline</span>
          {jobNames.map((name) => (
            <span key={name} className="text-center">
              {name}
            </span>
          ))}
        </div>
        {jobGrid.map(({ iid, jobs, change }, r) => (
          <Fragment key={iid}>
            {change && (
              <p className="flex items-center gap-2 pt-1.5 pb-0.5 font-sans text-[11px] text-brand-ink">
                <span aria-hidden className="h-px w-3 bg-brand/50" />
                <span className="shrink-0">
                  <code className="font-mono">.forgust/workflows/ci.yml</code> · {change}
                </span>
                <span aria-hidden className="h-px flex-1 bg-brand/50" />
              </p>
            )}
            <div className={row}>
              <span className="text-fd-muted-foreground">#{iid}</span>
              {jobs.map(({ definition, added }, c) => (
                <span
                  key={jobNames[c]}
                  className={cn(
                    'reveal-cell flex h-7 items-center justify-center rounded-md',
                    added ? 'bg-brand font-semibold text-white' : 'bg-fd-muted text-fd-muted-foreground',
                  )}
                  style={{ '--cell-delay': `${r * 90}ms` } as CSSProperties}
                >
                  {definition}
                </span>
              ))}
            </div>
          </Fragment>
        ))}
        <p className="mt-3 flex flex-wrap justify-between gap-x-4 border-t border-fd-border pt-3 font-sans text-sm">
          <span>
            {pipelines.length * jobNames.length} jobs in {pipelines.length} pipelines
          </span>
          <span className="font-semibold text-brand-ink">{seen.size} definitions stored</span>
        </p>
      </div>
    </Figure>
  );
}

const outcomes: { factor: string; what: string; bars: [string, number][]; note: string }[] = [
  {
    factor: '14.1×',
    what: 'smaller, a finished log',
    bars: [
      ['2.2 MiB of text', 1],
      ['≈ 163 KiB stored', 1 / 14.1],
    ],
    note: 'with gzip -6: 7.7×',
  },
  {
    factor: '16.5×',
    what: 'fewer bytes written, a live log',
    bars: [
      ['2,112 KiB before', 1],
      ['128 KiB now', 128 / 2112],
    ],
    note: 'for 128 KiB of log, in updates of 4 KiB',
  },
  {
    factor: '4.4×',
    what: 'smaller, the job definitions',
    bars: [
      ['158 KB before', 1],
      ['36 KB now', 36 / 158],
    ],
    note: '149 jobs, 33 definitions',
  },
];

/** The three results side by side, each a factor and the bars it comes from. */
export function Shrinkage() {
  return (
    <Figure caption="What each change saved on the logs of two of Forgust's own builds, and in a development database.">
      <ul className="grid gap-4 sm:grid-cols-3">
        {outcomes.map(({ factor, what, bars, note }, i) => (
          <li key={factor} className="flex flex-col rounded-lg border border-fd-border bg-fd-background p-4">
            <span className="font-display text-4xl font-bold tracking-tight text-brand">{factor}</span>
            {/* two lines kept, so the bars of the three line up */}
            <span className="mt-1 text-sm font-medium sm:min-h-10">{what}</span>
            <span className="mt-4 space-y-2">
              {bars.map(([label, share], b) => (
                <span key={label} className="block">
                  <span className="relative block h-2 overflow-hidden rounded-full bg-fd-muted">
                    <span
                      className={cn(
                        'bar-fill absolute inset-y-0 left-0 rounded-full',
                        b === 0 ? 'bg-fd-muted-foreground/40' : 'bg-brand',
                      )}
                      style={
                        // a sliver at least, so the smallest stays in sight
                        { width: `max(${share * 100}%, 4px)`, '--bar-delay': `${i * 150 + b * 200}ms` } as CSSProperties
                      }
                    />
                  </span>
                  <span className="mt-1 block font-mono text-[11px] text-fd-muted-foreground">{label}</span>
                </span>
              ))}
            </span>
            <span className="mt-auto pt-4 text-xs text-fd-muted-foreground">{note}</span>
          </li>
        ))}
      </ul>
    </Figure>
  );
}
