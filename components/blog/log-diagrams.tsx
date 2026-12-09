import { ArrowDown, ArrowRight, Database, HardDrive, Play, Square } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Figure } from '@/components/blog/diagrams';
import { cn } from '@/lib/cn';

const stages = [
  { icon: Play, title: 'Job runs', body: 'the runner sends its log every 3 s' },
  { icon: Database, title: 'Postgres', body: 'the live log, followed on the job page' },
  { icon: Square, title: 'Job ends', body: 'the log is archived, once' },
  { icon: HardDrive, title: 'Blob store', body: 'job.log.zst, local disk or S3' },
];

/** Where a job's log lives: in Postgres while the job runs, in the blob store once it ends. */
export function LogLifecycle() {
  return (
    <Figure caption="A live log stays in Postgres while its job runs. Once the job ends it moves to the blob store, where it stays: since 0.5.0, compressed.">
      <ol className="grid gap-2 sm:grid-cols-4 sm:gap-0">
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
              <span className="mt-1 text-[11px] leading-snug text-fd-muted-foreground">{body}</span>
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
      <div className="mt-4 hidden grid-cols-4 gap-3 text-center font-mono text-[11px] tracking-wider uppercase sm:grid">
        <span className="col-span-2 border-t-2 border-fd-border pt-2 text-fd-muted-foreground">live · minutes</span>
        <span className="col-span-2 border-t-2 border-brand pt-2 text-brand-ink">archived · forever</span>
      </div>
    </Figure>
  );
}

type Ratio = { label: string; value: number; shipped?: boolean };

const ratios: { log: string; rows: Ratio[] }[] = [
  {
    log: 'verbose cargo build, 1.3 MiB',
    rows: [
      { label: 'gzip -6', value: 10.2 },
      { label: 'zstd -3', value: 12.3 },
      { label: 'zstd -9, whole file', value: 14.9 },
      { label: 'zstd -9, 1 MiB frames', value: 13.8, shipped: true },
      { label: 'zstd -9, 256 KiB frames', value: 11.9 },
    ],
  },
  {
    log: 'vite build, 63 KiB',
    rows: [
      { label: 'gzip -6', value: 7.7 },
      { label: 'zstd -3', value: 7.7 },
      { label: 'zstd -9, whole file', value: 8.4 },
      { label: 'zstd -9, 1 MiB frames', value: 8.3, shipped: true },
      { label: 'zstd -9, 256 KiB frames', value: 8.3 },
    ],
  },
];
const maxRatio = 15;

/** How many times smaller each way stores the two logs, as bars that grow once they are scrolled to. */
export function RatioBars() {
  return (
    <Figure
      caption={
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-brand" /> shipped
          </span>
          <span>The log's size over the stored size: longer is smaller. Real job logs, timestamps included.</span>
        </span>
      }
    >
      <div className="space-y-8">
        {ratios.map(({ log, rows }, g) => (
          <div key={log}>
            <p className="mb-3 text-sm font-semibold">{log}</p>
            <dl className="space-y-2.5">
              {rows.map((row, i) => (
                <div key={row.label} className="grid gap-1 sm:grid-cols-[minmax(0,12rem)_1fr] sm:items-center sm:gap-4">
                  <dt className={cn('font-mono text-xs', row.shipped ? 'text-brand-ink' : 'text-fd-muted-foreground')}>
                    {row.label}
                  </dt>
                  <dd className="flex items-center gap-3">
                    <span className="relative h-3 flex-1 overflow-hidden rounded-full bg-fd-muted">
                      <span
                        className={cn(
                          'bar-fill absolute inset-y-0 left-0 rounded-full',
                          row.shipped ? 'bg-brand' : 'bg-fd-muted-foreground/35',
                        )}
                        style={
                          {
                            width: `${(row.value / maxRatio) * 100}%`,
                            '--bar-delay': `${(g * rows.length + i) * 90}ms`,
                          } as CSSProperties
                        }
                      />
                    </span>
                    <span
                      className={cn(
                        'w-12 shrink-0 text-right font-mono text-xs tabular-nums',
                        row.shipped ? 'font-semibold text-brand-ink' : 'text-fd-muted-foreground',
                      )}
                    >
                      {row.value.toFixed(1)}×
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

/** Which definition each job of a few pipelines has: three configs, nine jobs. */
const jobs = [
  { name: 'build', def: 'A' },
  { name: 'test', def: 'B' },
  { name: 'lint', def: 'C' },
  { name: 'build', def: 'A' },
  { name: 'test', def: 'B' },
  { name: 'lint', def: 'C' },
  { name: 'build', def: 'A' },
  { name: 'test', def: 'B' },
  { name: 'lint', def: 'C' },
];
const definitions = ['A', 'B', 'C'];

/** Every job holding its own definition, then the jobs pointing to the few definitions they share. */
export function SharedDefinitions() {
  return (
    <Figure caption="Three pipelines of a config that did not change: nine jobs, three distinct definitions. Before 0.5.0 each row held its own copy, 84% of the row. Now each definition is stored once per project and content.">
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <p className="mb-3 font-mono text-[11px] tracking-wider text-fd-muted-foreground uppercase">Before 0.5.0</p>
          <div className="space-y-1">
            {jobs.map((job, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: rows of a fixed table
              <div key={i} className="flex h-6 items-center gap-1 font-mono text-[11px]">
                <span className="flex h-full w-[16%] items-center rounded-sm bg-fd-muted px-1.5 text-fd-muted-foreground">
                  {job.name}
                </span>
                <span
                  className="posting-cell flex h-full flex-1 items-center rounded-sm bg-fd-muted-foreground/25 px-2 text-fd-muted-foreground"
                  style={{ '--cell-delay': `${i * 60}ms` } as CSSProperties}
                >
                  spec {job.def}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-3 font-mono text-[11px] tracking-wider text-brand-ink uppercase">Since 0.5.0</p>
          <div className="flex gap-3">
            <div className="flex-1 space-y-1">
              {jobs.map((job, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: rows of a fixed table
                <div key={i} className="flex h-6 items-center gap-1 font-mono text-[11px]">
                  <span className="flex h-full flex-1 items-center rounded-sm bg-fd-muted px-1.5 text-fd-muted-foreground">
                    {job.name}
                  </span>
                  <span
                    className="posting-cell flex h-full w-8 items-center justify-center rounded-sm border border-brand/50 text-brand-ink"
                    style={{ '--cell-delay': `${600 + i * 60}ms` } as CSSProperties}
                  >
                    → {job.def}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex w-[42%] flex-col justify-around gap-1">
              {definitions.map((def, i) => (
                <span
                  key={def}
                  className="posting-cell flex h-14 items-center justify-center rounded-md bg-brand font-mono text-xs font-semibold text-white"
                  style={{ '--cell-delay': `${1200 + i * 150}ms` } as CSSProperties}
                >
                  definition {def}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Figure>
  );
}
