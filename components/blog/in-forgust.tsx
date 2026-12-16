import { Hourglass, Zap } from 'lucide-react';
import type { ReactNode } from 'react';
import { type BlockKind, demoBlocks, kinds } from '@/components/blog/demo-repo';
import { Figure } from '@/components/blog/diagrams';
import { cn } from '@/lib/cn';

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-1 border-t border-fd-border px-4 py-3 first:border-t-0 sm:grid-cols-[7rem_1fr]">
      <span className="text-[11px] font-medium tracking-wide text-fd-muted-foreground uppercase">{label}</span>
      <div className="min-w-0 space-y-0.5 text-xs">{children}</div>
    </div>
  );
}

const Id = ({ children }: { children: ReactNode }) => (
  <span className="font-mono text-brand-ink underline underline-offset-2">{children}</span>
);

/** What pull request #144 changed, as files and as blocks: the blocks most changed first. */
const touched: [string, number][] = [
  ['forgust-server', 23],
  ['forgust-web', 13],
  ['forgust-workflows', 12],
  ['forgust-runner', 11],
  ['forgust-runner-protocol', 9],
  ['forgust-db-migrations', 6],
  ['forgust-runner-agent', 4],
  ['CI', 2],
  ['forgust-db', 2],
  ['image-forgust-runner', 1],
];
const added = [
  'forgust-runner',
  'forgust-runner-agent',
  'forgust-runner-protocol',
  'forgust-workflows',
  'image-forgust-runner',
];
const linked: [string, string, string][] = [
  ['forgust-runner', 'uses', 'forgust-runner-protocol'],
  ['forgust-runner-agent', 'uses', 'forgust-runner-protocol'],
  ['forgust-server', 'uses', 'forgust-runner-protocol'],
  ['forgust-server', 'uses', 'forgust-workflows'],
  ['forgust-workflows', 'uses', 'forgust-runner-protocol'],
  ['image-forgust-runner', 'builds', 'forgust-runner'],
  ['image-forgust-runner', 'builds', 'forgust-runner-agent'],
];

/** The Smart View's facts on a merge request's page, for Forgust's pull request #144. */
export function MrFacts() {
  const changes = [
    ...added.map((id) => (
      <p key={id}>
        Adds the block <Id>{id}</Id>
      </p>
    )),
    ...linked.map(([from, verb, to]) => (
      <p key={`${from}-${to}`}>
        <Id>{from}</Id> now {verb} <Id>{to}</Id>
      </p>
    )),
  ];

  return (
    <Figure caption="Pull request #144, which gave Forgust its runner, as its merge request's page tells it in 0.12.0, once imported: the blocks it changes, the most changed first, and what it changes to the map. Eight lines at most, then a count. Who knows each block is left out here.">
      <div className="overflow-hidden rounded-lg border border-fd-border bg-fd-background">
        <p className="border-b border-fd-border bg-fd-muted/50 px-4 py-2 text-xs">
          <span className="font-mono font-semibold">!144</span> feat: forgust runner, its docker executor and the runner
          pages
        </p>
        <Fact label="Blocks">
          {touched.slice(0, 6).map(([id, files]) => (
            <p key={id}>
              <Id>{id}</Id> <span className="text-fd-muted-foreground">· {files} files</span>
            </p>
          ))}
          <p className="text-fd-muted-foreground">and {touched.length - 6} more</p>
          <p className="text-brand-ink underline underline-offset-2">See them in the Smart View</p>
        </Fact>
        <Fact label="Map changes">
          {changes.slice(0, 8)}
          <p className="text-fd-muted-foreground">and {changes.length - 8} more</p>
        </Fact>
      </div>
    </Figure>
  );
}

type Change = { what: ReactNode; file: string; its: boolean };

const naive: Change[] = [
  { what: '+ db-client', file: 'packages/db-client/package.json', its: true },
  { what: '+ storefront uses db-client', file: 'apps/storefront/package.json', its: true },
  { what: '− billing', file: 'services/billing/Cargo.toml', its: false },
];

/** A merge request's map against the default branch's, and the changes that are its own. */
export function MapDiff() {
  const map = (title: string, blocks: { id: string; note?: string }[], links: string[]) => (
    <div className="min-w-0 rounded-lg border border-fd-border bg-fd-background p-3">
      <p className="mb-2 text-[11px] font-semibold">{title}</p>
      <ul className="space-y-1 font-mono text-[11px]">
        {blocks.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center gap-x-1.5">
            <span className="size-1.5 rounded-full bg-fd-muted-foreground/60" />
            {b.id}
            {b.note && <span className="font-sans text-[10px] text-fd-muted-foreground">{b.note}</span>}
          </li>
        ))}
        {links.map((l) => (
          <li key={l} className="text-fd-muted-foreground">
            {l}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <Figure caption="An example after Forgust's demo: a merge request makes the storefront read the database through a new package, while the default branch, since the merge request left it, gained a billing service. Map to map, the merge request would seem to remove it; no file it changes says so, so it is not its change.">
      <div className="grid gap-3 sm:grid-cols-2">
        {map(
          'The default branch now',
          [{ id: 'storefront' }, { id: 'api' }, { id: 'billing', note: 'came since the merge request left' }],
          ['storefront → api'],
        )}
        {map(
          "The merge request's head",
          [{ id: 'storefront' }, { id: 'api' }, { id: 'db-client', note: 'new' }],
          ['storefront → api', 'storefront → db-client'],
        )}
      </div>
      <div className="mt-3 rounded-lg border border-fd-border bg-fd-background p-3">
        <p className="mb-2 text-[11px] font-semibold">Map to map, and whose change it is</p>
        <ul className="space-y-1.5 text-xs">
          {naive.map((c) => (
            <li key={c.file} className="flex flex-wrap items-baseline gap-x-2">
              <span
                className={cn(
                  'font-mono',
                  c.its ? 'font-semibold text-brand-ink' : 'text-fd-muted-foreground line-through',
                )}
              >
                {c.what}
              </span>
              <span className="font-mono text-[10px] text-fd-muted-foreground">{c.file}</span>
              <span className={cn('ml-auto text-[11px]', c.its ? 'text-brand-ink' : 'text-fd-muted-foreground')}>
                {c.its ? '✓ a file it changes' : 'a file it does not change'}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 border-t border-dashed border-fd-border pt-2 text-xs">
          <span className="mr-2 text-[11px] font-medium tracking-wide text-fd-muted-foreground uppercase">
            Map changes
          </span>
          Adds the block <Id>db-client</Id> · <Id>storefront</Id> now uses <Id>db-client</Id>
        </p>
      </div>
    </Figure>
  );
}

type Node = { id: string; kind: BlockKind; through?: string; children?: Node[] };

/** What reaches forgust-runner-protocol in Forgust's map at 0.12.0: who uses it, and through whom. */
const chain: Node = {
  id: 'forgust-runner-protocol',
  kind: 'rust',
  children: [
    {
      id: 'forgust-runner',
      kind: 'rust',
      children: [{ id: 'image-forgust-runner', kind: 'docker', through: 'forgust-runner' }],
    },
    { id: 'forgust-runner-agent', kind: 'rust' },
    {
      id: 'forgust-server',
      kind: 'rust',
      children: [
        {
          id: 'image',
          kind: 'docker',
          through: 'forgust-server',
          children: [
            {
              id: 'forgust',
              kind: 'service',
              through: 'image',
              children: [{ id: 'runner', kind: 'service', through: 'forgust' }],
            },
          ],
        },
      ],
    },
    { id: 'forgust-workflows', kind: 'rust' },
  ],
};

function Tree({ node, root }: { node: Node; root?: boolean }) {
  return (
    <li
      className={cn(
        !root &&
          'relative pl-5 before:absolute before:top-0 before:left-1.5 before:h-3.5 before:w-3 before:rounded-bl-md before:border-b before:border-l before:border-brand/60',
      )}
    >
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs',
          root ? 'border-fd-foreground/30 bg-fd-background font-semibold' : 'border-brand/50 bg-brand-soft',
        )}
      >
        <span className="size-2 rounded-full" style={{ background: kinds[node.kind].color }} />
        <span className="font-mono">{node.id}</span>
        <span className="text-[10px] text-fd-muted-foreground">{kinds[node.kind].name}</span>
      </span>
      {node.children && (
        <ul className="mt-1 ml-1 space-y-1 border-l border-brand/60">
          {node.children.map((c) => (
            <Tree key={c.id} node={c} />
          ))}
        </ul>
      )}
    </li>
  );
}

const reached = (n: Node): Node[] => (n.children ?? []).flatMap((c) => [c, ...reached(c)]);

/** "If it changes", in a block's panel: what depends on it, directly or through others. */
export function ImpactTree() {
  const further = reached(chain).filter((n) => n.through);

  return (
    <Figure caption="In Forgust's map at 0.12.0, the protocol between Forgust and its runner: four crates use it, and through them two images and two compose services depend on it. The panel lists those that do not use it themselves, with the block they depend on it through; Light them up lights the whole chain on the map.">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <ul className="min-w-0 overflow-x-auto pb-1">
          <Tree node={chain} root />
        </ul>
        <div className="min-w-0 rounded-lg border border-fd-border bg-fd-background p-3">
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold">
            <Zap className="size-3.5 text-brand-ink" aria-hidden />
            If it changes
            <span className="ml-auto rounded-md border border-brand bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand-ink">
              Light them up
            </span>
          </p>
          <p className="mb-2 text-xs text-fd-muted-foreground">It reaches 8 blocks: those that use it, and these:</p>
          <ul className="space-y-1.5">
            {further.map((n) => (
              <li key={n.id} className="text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full" style={{ background: kinds[n.kind].color }} />
                  <span className="font-mono text-brand-ink">{n.id}</span>
                </span>
                <span className="block pl-3.5 text-[11px] text-fd-muted-foreground">through {n.through}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Figure>
  );
}

/** The jobs of the test repository's CI, and the block each goes to. */
const jobs: { job: string; block?: string; why: string }[] = [
  { job: 'api-test', block: 'api', why: 'rules: changes: crates/api/**/*' },
  { job: 'core-test', block: 'core', why: 'the rules of the .core it extends' },
  { job: 'docs-build', block: 'Docs', why: 'its own rules, over those it extends' },
  { job: 'web-build', block: 'Front', why: 'changes: paths: web/**/*' },
  { job: 'web-release', block: 'Front', why: 'named in assay.toml' },
  { job: 'lint', why: 'no rules: it runs for all' },
];

/** Blocks that depend on core, directly or through others: they wait while its jobs fail. */
const waiting = new Set(['api', 'image', 'web', 'api-service', 'image-web', 'web-service']);
const order = [
  'web-service',
  'api-service',
  'image-web',
  'image',
  'web',
  'api',
  'demo-ui',
  'db',
  'core',
  'core-migrations',
  'test-kit',
  'ci',
  'docs',
];

/** The test repository's CI on its map: core-test failed, and what depends on core waits. */
export function CiOnMap() {
  const byId = new Map(demoBlocks.map((b) => [b.id, b]));

  return (
    <Figure caption="The test repository's CI, its jobs given to blocks by the paths they run on, and a pipeline where core-test failed: core is lit, and the six blocks that depend on it, directly or through others, wait on it, as later stages wait on a failed one.">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <ul className="min-w-0 space-y-1.5 rounded-lg border border-fd-border bg-fd-background p-3 text-xs">
          <li className="mb-1 font-mono text-[10px] font-semibold text-fd-muted-foreground">.gitlab-ci.yml</li>
          {jobs.map((j) => (
            <li key={j.job} className="flex flex-wrap items-baseline gap-x-2">
              <span
                className={cn('font-mono font-semibold', j.job === 'core-test' && 'text-red-600 dark:text-red-400')}
              >
                {j.job}
              </span>
              <span className={cn('font-mono', j.block ? 'text-brand-ink' : 'text-fd-muted-foreground')}>
                → {j.block ?? 'no block'}
              </span>
              <span className="basis-full text-[11px] text-fd-muted-foreground">{j.why}</span>
            </li>
          ))}
        </ul>
        <ul className="grid min-w-0 grid-cols-2 content-start gap-2 sm:grid-cols-3">
          {order.map((id) => {
            const b = byId.get(id);
            if (!b) return null;
            const failed = id === 'core';
            const waits = waiting.has(id);

            return (
              <li
                key={id}
                className={cn(
                  'min-w-0 rounded-lg border bg-fd-background px-2 py-1.5',
                  failed ? 'border-red-500 ring-2 ring-red-500/30' : 'border-fd-border',
                )}
              >
                <span className="flex items-center gap-1 truncate text-[10px] text-fd-muted-foreground">
                  <span className="size-1.5 shrink-0 rounded-full" style={{ background: kinds[b.kind].color }} />
                  {kinds[b.kind].name}
                </span>
                <span className="block truncate text-xs font-semibold">{b.title}</span>
                {failed && <span className="block text-[10px] text-red-600 dark:text-red-400">core-test failed</span>}
                {waits && (
                  <span className="flex items-center gap-1 text-[10px] text-fd-muted-foreground">
                    <Hourglass className="size-3" aria-hidden /> waits on core
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </Figure>
  );
}
