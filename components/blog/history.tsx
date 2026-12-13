import { ArrowLeft, ArrowRight, History } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { Figure } from '@/components/blog/diagrams';
import { forgustHistory } from '@/components/blog/forgust-history';
import { cn } from '@/lib/cn';

const at = (i: number) => `${((i + 0.5) / forgustHistory.length) * 100}%`;
const releases = forgustHistory.flatMap((c, i) => (c.release ? [{ name: c.release, i }] : []));
const chapters = forgustHistory.flatMap((c, i) => (c.read === 'chapter' ? [i] : []));
const mapped = forgustHistory.filter((c) => c.read !== 'skipped').length;

/** Forgust's commits from 0.8.0 to 0.12.0, each as assay reads it: not mapped, mapped, or a chapter. */
export function ForgustStrip() {
  return (
    <Figure
      caption={
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-1.5 rounded-sm bg-brand" /> changed the map
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-1.5 rounded-sm bg-fd-muted-foreground/45" /> mapped, the map as it was
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-1.5 rounded-sm border border-fd-muted-foreground/50" /> not mapped
          </span>
          <span>Forgust&apos;s main branch from 0.8.0 to 0.12.0, a commit a bar.</span>
        </span>
      }
    >
      <div className="relative pt-14 pb-8">
        <div
          className="absolute top-0 -translate-x-1/2 text-center text-[11px] leading-tight"
          style={{ left: at((chapters[0] + chapters[chapters.length - 1]) / 2) }}
        >
          <span className="block font-semibold whitespace-nowrap text-brand-ink">#144 and #163</span>
          <span className="block whitespace-nowrap text-fd-muted-foreground">6 blocks, 9 links</span>
          <span className="mx-auto mt-1 block h-3 w-px bg-brand" />
        </div>
        <ol
          className="grid h-10 items-end gap-px sm:gap-0.5"
          style={{ gridTemplateColumns: `repeat(${forgustHistory.length}, minmax(0, 1fr))` }}
        >
          {forgustHistory.map((c, i) => (
            <li
              key={c.sha}
              title={`${c.sha} ${c.title}`}
              className={cn(
                'reveal-cell rounded-sm',
                c.read === 'chapter' && 'h-10 bg-brand',
                c.read === 'mapped' && 'h-6 bg-fd-muted-foreground/45',
                c.read === 'skipped' && 'h-6 border border-fd-muted-foreground/50',
              )}
              style={{ '--cell-delay': `${i * 12}ms` } as CSSProperties}
            />
          ))}
        </ol>
        <span className="absolute bottom-0 left-0 font-mono text-[10px] text-fd-muted-foreground">0.8.0</span>
        {releases.map((r) => (
          <span
            key={r.name}
            className={cn(
              'absolute bottom-0 font-mono text-[10px] text-fd-muted-foreground',
              r.i === forgustHistory.length - 1 ? 'right-0' : '-translate-x-1/2',
            )}
            style={r.i === forgustHistory.length - 1 ? undefined : { left: at(r.i) }}
          >
            {r.name}
          </span>
        ))}
      </div>
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs">
        <span>{forgustHistory.length} commits</span>
        <span>{mapped} mapped</span>
        <span className="font-semibold text-brand-ink">{chapters.length} chapters</span>
        <span className="text-fd-muted-foreground">22 blocks, 17 links → 28 blocks, 26 links</span>
      </p>
    </Figure>
  );
}

function Manifest({ path, children }: { path: string; children: ReactNode }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-md border border-fd-border bg-fd-background">
      <p className="truncate border-b border-fd-border bg-fd-muted/50 px-2 py-1 font-mono text-[10px] text-fd-muted-foreground">
        {path}
      </p>
      <pre className="overflow-x-auto px-2 py-1.5 font-mono text-[11px] leading-snug">{children}</pre>
    </div>
  );
}

const cases: { what: string; before: ReactNode; after: ReactNode; told: string; why: string }[] = [
  {
    what: 'Renamed',
    before: (
      <Manifest path="crates/core/Cargo.toml">
        {'[package]\nname = '}
        <span className="text-brand-ink">&quot;core&quot;</span>
      </Manifest>
    ),
    after: (
      <Manifest path="crates/core/Cargo.toml">
        {'[package]\nname = '}
        <span className="text-brand-ink">&quot;base&quot;</span>
      </Manifest>
    ),
    told: '» core is now base',
    why: 'The same manifest under another id. api uses base as it used core: no link comes or goes.',
  },
  {
    what: 'Another kind',
    before: <Manifest path="tools/tool/package.json">{'{ "name": "tool",\n  "bin": "index.js" }'}</Manifest>,
    after: <Manifest path="tools/tool/Cargo.toml">{'[package]\nname = "tool"'}</Manifest>,
    told: '~ tool: node -> rust',
    why: 'The same id, of another kind: a tool rewritten in Rust.',
  },
  {
    what: 'A service',
    before: (
      <Manifest path="compose.yml">
        {'services:\n  '}
        <span className="text-brand-ink">cache</span>
        {':\n    image: redis:7'}
      </Manifest>
    ),
    after: (
      <Manifest path="compose.yml">
        {'services:\n  '}
        <span className="text-brand-ink">sessions</span>
        {':\n    image: redis:7'}
      </Manifest>
    ),
    told: '» cache is now sessions',
    why: 'Services share their compose file: one is the other when it runs the same image.',
  },
];

/** How a block is known again from one map to the next: renamed, or of another kind. */
export function SameBlock() {
  return (
    <Figure caption="A block found under another id, of the same kind, in the same manifest or holding the same folders, is renamed rather than removed and added; a service, when it runs the same image. A block of the same id and another kind has changed kind. The lines are those assay history prints; the first two cases are in its tests, the service is an example.">
      <div className="grid gap-3 sm:grid-cols-3">
        {cases.map((c) => (
          <div key={c.what} className="flex min-w-0 flex-col gap-2 rounded-lg border border-fd-border bg-fd-card p-3">
            <p className="text-xs font-semibold">{c.what}</p>
            {c.before}
            <ArrowRight className="mx-auto size-3.5 rotate-90 text-fd-muted-foreground" aria-hidden />
            {c.after}
            <p className="rounded-md bg-brand-soft px-2 py-1 font-mono text-xs font-semibold text-brand-ink">
              {c.told}
            </p>
            <p className="text-[11px] leading-snug text-fd-muted-foreground">{c.why}</p>
          </div>
        ))}
      </div>
    </Figure>
  );
}

function Section({
  icon,
  title,
  count,
  children,
}: {
  icon: ReactNode;
  title: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-fd-border px-4 py-3">
      <p className="mb-2 flex items-center gap-2 text-xs font-semibold">
        {icon}
        {title}
        <span className="rounded-full bg-fd-muted px-1.5 font-mono text-[10px] font-normal text-fd-muted-foreground">
          {count}
        </span>
      </p>
      {children}
    </section>
  );
}

function Linked({ name, since }: { name: string; since: string }) {
  return (
    <li className="flex items-center gap-x-2 text-xs">
      <span className="size-2 shrink-0 rounded-full" style={{ background: '#c0581f' }} />
      <span className="min-w-0 grow truncate font-mono">{name}</span>
      <span className="hidden text-fd-muted-foreground sm:inline">uses</span>
      <span className="shrink-0 text-fd-muted-foreground">
        since <span className="font-medium text-brand-ink underline underline-offset-2">{since}</span>
      </span>
    </li>
  );
}

/** A block's panel in the Smart View: its links, since when each is there, and its history. */
export function BlockStory() {
  return (
    <Figure caption="The panel of forgust-workflows, from Forgust's own history at 0.12.0, its pull requests imported: since when each link is there, and what each chapter did to the block, the latest first, with the map as it was then a click away.">
      <div className="overflow-hidden rounded-lg border border-fd-border bg-fd-background">
        <div className="px-4 py-3">
          <p className="flex items-center gap-1.5 text-[11px] text-fd-muted-foreground">
            <span className="size-2 rounded-full" style={{ background: '#c0581f' }} />
            Rust crate · library
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold">forgust-workflows</p>
          <p className="mt-1 text-xs text-fd-muted-foreground">
            Reads .forgust/workflows, Forgust&apos;s own CI format, and plans the jobs a Forgust runner runs
          </p>
        </div>
        <Section
          icon={<ArrowRight className="size-3.5 text-fd-muted-foreground" aria-hidden />}
          title="Needs"
          count={2}
        >
          <ul className="space-y-1.5">
            <Linked name="forgust-expr" since="!163" />
            <Linked name="forgust-runner-protocol" since="!144" />
          </ul>
        </Section>
        <Section
          icon={<ArrowLeft className="size-3.5 text-fd-muted-foreground" aria-hidden />}
          title="Used by"
          count={1}
        >
          <ul className="space-y-1.5">
            <Linked name="forgust-server" since="!144" />
          </ul>
        </Section>
        <Section icon={<History className="size-3.5 text-fd-muted-foreground" aria-hidden />} title="History" count={2}>
          <ul className="space-y-2.5">
            {[
              {
                what: 'Now uses forgust-expr',
                mr: '!163 feat: runtime expressions, step files and workflow commands for .forgust/workflows',
              },
              {
                what: 'Added · forgust-server now uses it · Now uses forgust-runner-protocol',
                mr: '!144 feat: forgust runner, its docker executor and the runner pages',
              },
            ].map((c) => (
              <li key={c.mr} className="text-xs">
                <span className="block font-medium">{c.what}</span>
                <span className="block text-[11px] text-fd-muted-foreground">
                  <span className="text-brand-ink underline underline-offset-2">{c.mr}</span> · Dec 9
                </span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </Figure>
  );
}
