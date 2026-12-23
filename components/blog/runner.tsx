import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  FileCode,
  GitBranch,
  ListOrdered,
  Lock,
  type LucideIcon,
  ScrollText,
  Unlock,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { Figure } from '@/components/blog/diagrams';
import { cn } from '@/lib/cn';

const forges = ['Forgust', 'Forgejo', 'Gitea', 'GitLab CE'];

/**
 * From a push to its pipeline done, in milliseconds, the median of 10, in the order of `forges`
 * (scripts/forge-bench/results/ci-<forge>.json of 2026-12-19, on the branch feat/ci-bench).
 */
const pipelines: { label: string; note: string; done: number[] }[] = [
  { label: 'A one-line job', note: 'echo hello', done: [1012, 4553, 6723, 9057] },
  { label: 'A checkout', note: '2,000 files', done: [886, 4968, 7042, 8980] },
  { label: 'A cache', note: '200 MB', done: [1342, 16562, 6074, 9888] },
  { label: 'Four jobs in a row', note: 'each passing 10 MB to the next', done: [3818, 28590, 29506, 39210] },
  { label: 'Tests in 4 shards', note: 'each with a database', done: [4949, 9276, 10128, 16763] },
  { label: '20 jobs of 2 s', note: '8 at a time', done: [11315, 24132, 24528, 47827] },
];

const seconds = (ms: number) => (ms / 1000).toFixed(1);

/** The same pipelines on four forges, as bars that grow once they are scrolled to. */
export function ForgeTimes() {
  return (
    <Figure caption="Seconds from git push to the pipeline done, the median of 10: shorter is better. Each pipeline has its own scale. In orange, how many times sooner than the next fastest forge.">
      <div className="grid gap-x-8 gap-y-7 sm:grid-cols-2">
        {pipelines.map(({ label, note, done }, g) => {
          const [ours, ...others] = done;
          const slowest = Math.max(...done);

          return (
            <div key={label}>
              <p className="mb-2.5 flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold">
                  {label} <span className="block text-xs font-normal text-fd-muted-foreground">{note}</span>
                </span>
                <span className="font-display text-2xl font-bold text-brand-ink">
                  {(Math.min(...others) / ours).toFixed(1)}×
                </span>
              </p>
              <dl className="space-y-1.5">
                {forges.map((forge, i) => (
                  <div key={forge} className="grid grid-cols-[4.5rem_1fr_2.75rem] items-center gap-2 text-xs">
                    <dt className={i === 0 ? 'font-semibold text-brand-ink' : 'text-fd-muted-foreground'}>{forge}</dt>
                    <dd className="contents">
                      <span className="relative h-2.5 overflow-hidden rounded-full bg-fd-muted">
                        <span
                          className={cn(
                            'bar-fill absolute inset-y-0 left-0 rounded-full',
                            i === 0 ? 'bg-brand' : 'bg-fd-muted-foreground/35',
                          )}
                          style={
                            {
                              width: `${(done[i] / slowest) * 100}%`,
                              '--bar-delay': `${g * 120 + i * 80}ms`,
                            } as CSSProperties
                          }
                        />
                      </span>
                      <span
                        className={cn(
                          'text-right font-mono tabular-nums',
                          i === 0 ? 'font-semibold text-brand-ink' : 'text-fd-muted-foreground',
                        )}
                      >
                        {seconds(done[i])} s
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          );
        })}
      </div>
    </Figure>
  );
}

const slots = [
  { job: 'test 1/2', image: 'rust:1', state: 'steps running', tone: 'border-brand/40 bg-brand-soft/60' },
  { job: 'test 2/2', image: 'rust:1', state: 'steps running', tone: 'border-brand/40 bg-brand-soft/60' },
  { job: 'no job yet', image: 'rust:1', state: 'started ahead', tone: 'border-dashed border-fd-border' },
];

/** A name and what it keeps or does, in a box of the architecture. */
function Part({ icon: Icon, name, does }: { icon: LucideIcon; name: string; does: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-fd-muted text-fd-muted-foreground">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold">{name}</p>
        <p className="text-[11px] leading-snug text-fd-muted-foreground">{does}</p>
      </div>
    </div>
  );
}

/** Forgust, the connection a runner opens to it, and the machine where the jobs run. */
export function RunnerArchitecture() {
  return (
    <Figure caption="The dashed frame is your machine. The runner opens the connection, so nothing there listens for one.">
      <div className="grid gap-3 md:grid-cols-[10.5rem_7.5rem_1fr] md:items-stretch">
        <div className="rounded-lg border border-fd-border bg-fd-background p-4">
          <p className="mb-4 text-sm font-semibold">Forgust</p>
          <div className="grid gap-3.5">
            <Part icon={FileCode} name="Workflows" does="read here, turned into jobs" />
            <Part icon={ListOrdered} name="Queue" does="jobs waiting for a slot" />
            <Part icon={ScrollText} name="Logs" does="stored as they come" />
          </div>
        </div>
        <div className="flex flex-col justify-center gap-4 py-1 text-center font-mono text-[11px] text-fd-muted-foreground">
          <div>
            <p className="font-semibold text-brand-ink">WebSocket</p>
            <div aria-hidden className="my-1.5 flex items-center text-brand">
              <ArrowLeft className="-mr-1.5 size-4 shrink-0" />
              <span className="h-0.5 flex-1 bg-brand" />
              <ArrowRight className="-ml-1.5 size-4 shrink-0" />
            </div>
            <p>jobs, logs, results</p>
          </div>
          <div>
            <p className="font-semibold">HTTP</p>
            <div aria-hidden className="my-1.5 flex items-center">
              <ArrowLeft className="-mr-1.5 size-4 shrink-0" />
              <span className="flex-1 border-t border-dashed border-fd-muted-foreground" />
              <ArrowRight className="-ml-1.5 size-4 shrink-0" />
            </div>
            <p>caches, artifacts</p>
          </div>
        </div>
        <div className="rounded-lg border border-dashed border-fd-muted-foreground/50 p-3">
          <p className="mb-3 font-mono text-[11px] tracking-wider text-fd-muted-foreground uppercase">Your machine</p>
          <div className="rounded-lg border border-fd-border bg-fd-background p-4">
            <p className="mb-3 text-sm font-semibold">Runner</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Part icon={GitBranch} name="Git mirrors" does="one per repository" />
              <Part icon={Archive} name="Caches" does="kept on its disk" />
            </div>
          </div>
          <p className="py-2 text-center font-mono text-[11px] text-fd-muted-foreground">
            <ArrowDown className="mr-1 inline size-3.5" aria-hidden />a container per job, through Docker
          </p>
          <div className="grid grid-cols-3 gap-2">
            {slots.map(({ job, image, state, tone }) => (
              <div key={job} className={cn('min-w-0 rounded-lg border p-2.5', tone)}>
                <p className="text-xs font-semibold">{job}</p>
                <p className="font-mono text-[11px] text-fd-muted-foreground">{image}</p>
                <p className="mt-2 rounded bg-fd-card px-1.5 py-1 text-[11px] leading-snug">
                  <span className="font-mono font-semibold">agent</span>
                  <span className="block text-fd-muted-foreground">{state}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Figure>
  );
}

/** Messages of the protocol (crates/forgust-runner-protocol/src/message.rs), in the order of a job that goes well. */
const messages: { from: 'runner' | 'server'; name: string; says: string; log?: boolean }[] = [
  { from: 'runner', name: 'Hello', says: 'runner 12, 8 slots free' },
  { from: 'server', name: 'Challenge', says: 'sign these 32 bytes' },
  { from: 'runner', name: 'Authenticate', says: 'the signature' },
  { from: 'server', name: 'Welcome', says: 'a heartbeat every 15 s' },
  { from: 'server', name: 'Assign', says: 'job 4182, whole' },
  { from: 'runner', name: 'Accept', says: 'job 4182' },
  { from: 'runner', name: 'log frame', says: 'job 4182, from byte 0', log: true },
  { from: 'runner', name: 'log frame', says: 'job 4182, from byte 5,120', log: true },
  { from: 'runner', name: 'Finished', says: 'success, 9,216 bytes of log' },
  { from: 'server', name: 'Recorded', says: 'job 4182: forget it' },
];

/** What the runner and Forgust say to each other, from the connection to the end of a first job. */
export function RunnerConversation() {
  return (
    <Figure caption="A connection and its first job. Phases, heartbeats and free slots are left out. A dashed line is a binary frame of the log.">
      <div className="mb-3 flex justify-between font-mono text-[11px] tracking-wider text-fd-muted-foreground uppercase">
        <span>Runner</span>
        <span>Forgust</span>
      </div>
      <ol className="space-y-1.5">
        {messages.map(({ from, name, says, log }, i) => {
          const Arrow = from === 'runner' ? ArrowRight : ArrowLeft;

          return (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: messages in their order, one may repeat
              key={i}
              className={cn(
                'reveal-cell flex w-[88%] items-center gap-2.5 rounded-md border px-3 py-1.5 text-xs sm:w-[70%]',
                from === 'server' && 'ml-auto flex-row-reverse text-right',
                log
                  ? 'border-dashed border-brand/50'
                  : from === 'server'
                    ? 'border-brand/40 bg-brand-soft/60'
                    : 'border-fd-border bg-fd-background',
              )}
              style={{ '--cell-delay': `${i * 110}ms` } as CSSProperties}
            >
              <span className="sr-only">{from === 'runner' ? 'Runner: ' : 'Forgust: '}</span>
              <code className="shrink-0 font-mono font-semibold">{name}</code>
              <span className="min-w-0 flex-1 text-fd-muted-foreground">{says}</span>
              <Arrow className="size-3.5 shrink-0 text-brand-ink" aria-hidden />
            </li>
          );
        })}
      </ol>
    </Figure>
  );
}

const ways = [
  {
    icon: Lock,
    first: '16',
    rest: '03 01 …',
    title: 'TLS',
    body: "Runners and their jobs. The certificate is signed by Forgust's own authority.",
  },
  {
    icon: Unlock,
    first: '47',
    rest: '45 54 20 …',
    title: 'http',
    body: 'Browsers and reverse proxies, as before: these bytes are “GET ”.',
  },
];

/** Forgust's port: the first byte of a connection says whether it is TLS or http. */
export function OnePort() {
  return (
    <Figure caption="The first bytes of two connections to the same port. The first one is enough to tell them apart.">
      <p className="mb-4 text-center">
        <span className="rounded-md border border-fd-border bg-fd-background px-3 py-1.5 font-mono text-xs">
          git.example.com<span className="font-semibold text-brand-ink">:8080</span>
        </span>
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {ways.map(({ icon: Icon, first, rest, title, body }, i) => (
          <div
            key={title}
            className={cn(
              'rounded-lg border p-4',
              i === 0 ? 'border-brand/40 bg-brand-soft/60' : 'border-fd-border bg-fd-background',
            )}
          >
            <p className="flex items-center gap-1.5 font-mono text-xs">
              <span
                className={cn(
                  'reveal-cell rounded px-1.5 py-0.5 font-semibold',
                  i === 0 ? 'bg-brand text-white' : 'bg-fd-foreground text-fd-background',
                )}
              >
                {first}
              </span>
              <span className="text-fd-muted-foreground">{rest}</span>
            </p>
            <p className="mt-3 flex items-center gap-2 text-sm font-semibold">
              <Icon className={cn('size-4', i === 0 ? 'text-brand-ink' : 'text-fd-muted-foreground')} aria-hidden />
              {title}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-fd-muted-foreground">{body}</p>
          </div>
        ))}
      </div>
    </Figure>
  );
}

/** What happens around a job with a service, in twelfths of the figure: an order, not durations. */
const lanes: { label: string; at: number; span: number; tone: 'around' | 'steps' | 'after' }[] = [
  { label: 'Pull the images', at: 0, span: 3, tone: 'around' },
  { label: 'Update the git mirror', at: 0, span: 2, tone: 'around' },
  { label: 'Services get healthy', at: 3, span: 2, tone: 'around' },
  { label: 'Container, warm or made', at: 3, span: 1, tone: 'around' },
  { label: 'Steps', at: 5, span: 3, tone: 'steps' },
  { label: 'Save the changed caches', at: 8, span: 2, tone: 'after' },
  { label: 'Remove the containers', at: 10, span: 1, tone: 'after' },
  { label: 'Remove the files', at: 11, span: 1, tone: 'after' },
];

const laneTone = {
  around: 'bg-fd-muted-foreground/35',
  steps: 'bg-brand',
  after: 'border border-dashed border-fd-muted-foreground/60 bg-fd-muted',
};

const twelfth = (n: number) => `${(n / 12) * 100}%`;

/** The parts of a job: what overlaps before its steps, what is left for after its result. */
export function JobOverlap() {
  const row = 'grid grid-cols-[8.5rem_1fr] items-center gap-3 sm:grid-cols-[11rem_1fr]';

  return (
    <Figure caption="A job with a service, in Docker. The order of things, not their durations: with images in place and a warm container, what comes before the steps is short.">
      <div className="relative space-y-1.5">
        <div className={cn(row, 'pb-1 font-mono text-[11px]')}>
          <span />
          <span className="relative h-4">
            <span
              className="absolute -translate-x-full pr-1.5 whitespace-nowrap text-brand-ink"
              style={{ left: twelfth(8) }}
            >
              result sent
            </span>
          </span>
        </div>
        {lanes.map(({ label, at, span, tone }, i) => (
          <div key={label} className={row}>
            <span
              className={cn('text-xs', tone === 'steps' ? 'font-semibold text-brand-ink' : 'text-fd-muted-foreground')}
            >
              {label}
            </span>
            <span className="relative h-5 rounded-sm bg-fd-muted/50">
              <span
                className={cn('bar-fill absolute inset-y-0 rounded-sm', laneTone[tone])}
                style={{ left: twelfth(at), width: twelfth(span), '--bar-delay': `${i * 110}ms` } as CSSProperties}
              />
              <span aria-hidden className="absolute -inset-y-1 border-l-2 border-brand" style={{ left: twelfth(8) }} />
            </span>
          </div>
        ))}
      </div>
    </Figure>
  );
}
