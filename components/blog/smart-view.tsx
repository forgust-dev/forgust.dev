import { MousePointerClick } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { demoFiles } from '@/components/blog/demo-repo';
import { Figure } from '@/components/blog/diagrams';
import { SmartViewFrame } from '@/components/smart-view-frame';
import { cn } from '@/lib/cn';

/**
 * Forgust's own repository as `assay view` draws it, live: the page of the landing page as it was at 0.12.0,
 * kept apart so that what the post counts stays what it shows.
 */
export function LiveMap() {
  return (
    <div className="not-prose my-10">
      <SmartViewFrame
        src="/smart-view/forgust-0.12.0.html"
        title="The Smart View of the Forgust repository at 0.12.0"
        url="assay view · github.com/forgust-dev/forgust @ v0.12.0"
      />
      <p className="mt-3 flex items-start justify-center gap-2 text-xs text-fd-muted-foreground">
        <MousePointerClick className="mt-px size-4 shrink-0 text-brand-ink" aria-hidden />
        <span className="text-pretty">
          Forgust&apos;s own repository at 0.12.0, mapped by assay. Click a block: its links light up, and its panel
          says what it is, what it needs and who knows it.
        </span>
      </p>
    </div>
  );
}

/** The files of the test repository, those assay reads lit: its manifests, never a line of code. */
export function RepoFiles() {
  const read = demoFiles.filter((f) => f.read).length;
  const leftOut = demoFiles.filter((f) => f.leftOut).length;

  return (
    <Figure
      caption={
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-brand" /> its text is read
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm border border-fd-border bg-fd-background" /> only counted
          </span>
          <span>
            The repository assay&apos;s tests map. The rest of its files are only counted, by their path, for the block
            they fall in and its languages.
          </span>
        </span>
      }
    >
      <p className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 font-mono text-xs">
        <span className="text-fd-muted-foreground">{demoFiles.length} files</span>
        <span className="text-brand-ink">
          {read} read · {leftOut} left out
        </span>
      </p>
      <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {demoFiles.map((file, i) => {
          const cut = file.path.lastIndexOf('/');

          return (
            <li
              key={file.path}
              className={cn(
                'reveal-cell min-w-0 rounded-md border px-2 py-1.5 font-mono',
                file.read
                  ? 'border-brand/40 bg-brand-soft text-brand-ink'
                  : file.leftOut
                    ? 'border-dashed border-fd-border text-fd-muted-foreground'
                    : 'border-fd-border bg-fd-background text-fd-muted-foreground',
              )}
              style={{ '--cell-delay': `${i * 25}ms` } as CSSProperties}
            >
              <span className="block truncate text-[10px] opacity-75">
                {cut < 0 ? './' : file.path.slice(0, cut + 1)}
              </span>
              <span
                className={cn('block truncate text-xs', file.read && 'font-semibold', file.leftOut && 'line-through')}
              >
                {file.path.slice(cut + 1)}
              </span>
            </li>
          );
        })}
      </ul>
    </Figure>
  );
}

/** What a line of a manifest gives: a link, a guess, what its block is; or nothing, on purpose. */
type Tone = 'link' | 'guess' | 'block' | 'skip' | 'aside';

type Line = { code: string; tone?: Tone; note?: ReactNode };

const lineTone: Partial<Record<Tone, string>> = {
  link: 'bg-brand-soft/80',
  guess: 'bg-brand-soft/40',
  block: 'bg-fd-muted/60',
};

const noteTone: Record<Tone, string> = {
  link: 'bg-brand font-medium text-white',
  guess: 'border border-dashed border-brand font-medium text-brand-ink',
  block: 'bg-fd-muted text-fd-foreground ring-1 ring-fd-border',
  skip: 'text-fd-muted-foreground',
  aside: 'text-fd-muted-foreground',
};

/** A manifest, line by line, each with what assay makes of it. */
function Manifest({ path, lines }: { path: string; lines: Line[] }) {
  return (
    <div className="overflow-hidden rounded-lg border border-fd-border bg-fd-background">
      <p className="border-b border-fd-border bg-fd-muted/50 px-3 py-1.5 font-mono text-[11px] font-semibold">{path}</p>
      <ol className="py-1.5 font-mono text-xs">
        {lines.map(({ code, tone, note }, i) => (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: the lines of a file, in their order
            key={i}
            className={cn(
              'grid gap-x-4 gap-y-0.5 px-3 py-[3px] sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center',
              tone && lineTone[tone],
            )}
          >
            <code
              className={cn('min-w-0 overflow-x-auto whitespace-pre', tone === 'skip' && 'text-fd-muted-foreground')}
            >
              {code ? (
                <>
                  {/* the indentation is not struck through */}
                  {code.match(/^ */)?.[0]}
                  <span className={cn(tone === 'skip' && 'line-through decoration-fd-muted-foreground/50')}>
                    {code.trimStart()}
                  </span>
                </>
              ) : (
                ' '
              )}
            </code>
            {note && tone && (
              <span
                className={cn(
                  'justify-self-start rounded px-1.5 py-px font-sans text-[11px] whitespace-nowrap sm:justify-self-end',
                  noteTone[tone],
                )}
              >
                {note}
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

const legend = (
  <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
    <span className="flex items-center gap-1.5">
      <span className="size-2.5 rounded-sm bg-brand" /> a link, declared
    </span>
    <span className="flex items-center gap-1.5">
      <span className="size-2.5 rounded-sm border border-dashed border-brand" /> a link, guessed
    </span>
    <span className="flex items-center gap-1.5">
      <span className="size-2.5 rounded-sm bg-fd-muted ring-1 ring-fd-border" /> what the block is
    </span>
    <span className="flex items-center gap-1.5">
      <span className="text-[10px] line-through">abc</span> no link, on purpose
    </span>
  </span>
);

/** The manifests of the test repository's packages and image, and the links each line gives. */
export function ManifestLinks() {
  return (
    <Figure caption={legend}>
      <div className="space-y-4">
        <Manifest
          path="crates/api/Cargo.toml"
          lines={[
            { code: '[package]' },
            { code: 'name = "api"', tone: 'block', note: 'the block api' },
            { code: 'version = "0.1.0"' },
            { code: '' },
            { code: '[dependencies]' },
            { code: 'axum = "0.8"', tone: 'block', note: 'serves HTTP: role api' },
            { code: 'core.workspace = true', tone: 'link', note: 'api → core · uses' },
            { code: '' },
            { code: '[dev-dependencies]' },
            { code: 'test-kit = { path = "../test-kit" }', tone: 'skip', note: 'needed to test it, not to run it' },
          ]}
        />
        <Manifest
          path="web/package.json"
          lines={[
            { code: '{' },
            { code: '  "name": "web",', tone: 'block', note: 'the block web' },
            { code: '  "dependencies": {' },
            { code: '    "react": "19",', tone: 'block', note: 'a front end: role web' },
            { code: '    "@demo/ui": "workspace:*"', tone: 'link', note: 'web → demo-ui · uses' },
            { code: '  }' },
            { code: '}' },
          ]}
        />
        <Manifest
          path="Dockerfile"
          lines={[
            { code: 'FROM rust AS build' },
            { code: 'COPY Cargo.toml ./' },
            { code: 'COPY crates crates', tone: 'block', note: 'copies api, core and test-kit…' },
            { code: 'RUN cargo build --release -p api', tone: 'link', note: '…builds api: image → api · builds' },
            { code: 'FROM debian' },
            { code: 'COPY --from=build /app /app', tone: 'skip', note: 'from a stage, not the repository' },
          ]}
        />
      </div>
    </Figure>
  );
}

/** Values of environment variables, and whether assay reads a host in them. */
const hosts: { variable: string; before: string; host: string; after: string; names: boolean; why: string }[] = [
  {
    variable: 'DATABASE_URL',
    before: 'postgres://app:pw@',
    host: 'db',
    after: ':5432/app',
    names: true,
    why: 'after an @, before a port',
  },
  { variable: 'S3_ENDPOINT', before: 'http://', host: 's3', after: ':9000', names: true, why: 'after //' },
  { variable: 'PG_DSN', before: 'host=', host: 'db', after: ' port=5432', names: true, why: 'after host=' },
  {
    variable: 'REDIS_HOST',
    before: '',
    host: 'redis',
    after: '',
    names: true,
    why: 'the whole value of a host variable',
  },
  {
    variable: 'POSTGRES_USER',
    before: '',
    host: 'forgust',
    after: '',
    names: false,
    why: 'the whole value, but a user',
  },
  {
    variable: 'APP_URL',
    before: 'https://',
    host: 'web',
    after: '.example.com',
    names: false,
    why: 'web. is another host',
  },
  { variable: 'DB', before: 'my', host: 'db', after: '', names: false, why: 'inside a word' },
];

/** The compose file of the test repository, and when an environment variable names a service. */
export function ComposeGuess() {
  return (
    <Figure caption={legend}>
      <Manifest
        path="compose.yml"
        lines={[
          { code: 'services:' },
          { code: '  api:', tone: 'block', note: 'the service api-service' },
          { code: '    build: .', tone: 'link', note: 'api-service → image · runs' },
          { code: '    depends_on: [db]', tone: 'link', note: 'api-service → db · depends_on' },
          { code: '    environment:' },
          { code: '      DATABASE_URL: postgres://app:pw@db:5432/app', tone: 'aside', note: 'db: needed already' },
          { code: '  db:' },
          { code: '    image: postgres:17', tone: 'block', note: 'role database' },
          { code: '    environment:' },
          { code: '      POSTGRES_USER: api', tone: 'skip', note: 'a user, not a host' },
          { code: '  web:', tone: 'block', note: 'the service web-service' },
          { code: '    build: web', tone: 'link', note: 'web-service → image-web · runs' },
          { code: '    environment:' },
          { code: '      - API_URL=http://api:8080', tone: 'guess', note: 'web-service → api-service · connects' },
        ]}
      />
      <p className="mt-6 mb-2 text-sm font-semibold">Where a value names a service</p>
      <ul className="divide-y divide-fd-border rounded-lg border border-fd-border font-mono text-xs">
        {hosts.map(({ variable, before, host, after, names, why }) => (
          <li
            key={variable}
            className="grid gap-x-4 gap-y-0.5 px-3 py-1.5 sm:grid-cols-[8.5rem_minmax(0,1fr)_auto] sm:items-center"
          >
            <span className="text-fd-muted-foreground">{variable}</span>
            <span className="min-w-0 truncate">
              {before}
              <mark
                className={cn(
                  'rounded px-0.5',
                  names ? 'bg-brand font-semibold text-white' : 'bg-fd-muted text-fd-foreground ring-1 ring-fd-border',
                )}
              >
                {host}
              </mark>
              {after}
            </span>
            <span className={cn('font-sans text-[11px]', names ? 'text-brand-ink' : 'text-fd-muted-foreground')}>
              {names ? '✓' : '✗'} {why}
            </span>
          </li>
        ))}
      </ul>
    </Figure>
  );
}
