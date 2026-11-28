import {
  ArrowRight,
  Boxes,
  Check,
  GitMerge,
  GitPullRequestArrow,
  KanbanSquare,
  Plug,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Workflow,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Screenshot } from '@/components/logo';
import { SmartViewFrame } from '@/components/smart-view-frame';
import { cn } from '@/lib/cn';
import { currentVersion, productRepoUrl } from '@/lib/shared';

const quickStartUrl = `${productRepoUrl}#quick-start`;

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      <Hero />
      <Stats />
      <Highlights />
      <Features />
      <Performance />
      <FinalCta />
    </main>
  );
}

/* ---------- building blocks ---------- */

function Section({ id, className, children }: { id?: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={cn('mx-auto w-full max-w-6xl px-4 sm:px-6', className)}>
      {children}
    </section>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="mb-3 font-mono text-xs font-medium tracking-wider text-brand-ink uppercase">{children}</p>;
}

function SectionTitle({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-12 max-w-2xl">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">{title}</h2>
      {children && <p className="mt-4 text-lg text-fd-muted-foreground text-pretty">{children}</p>}
    </div>
  );
}

function ButtonLink({
  href,
  variant = 'primary',
  children,
}: {
  href: string;
  variant?: 'primary' | 'secondary';
  children: ReactNode;
}) {
  const external = href.startsWith('http');
  return (
    <Link
      href={href}
      {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
      className={cn(
        'inline-flex h-11 items-center gap-2 rounded-lg px-5 text-sm font-semibold transition-colors',
        variant === 'primary'
          ? 'bg-fd-foreground text-fd-background hover:opacity-90 dark:bg-brand dark:text-fd-background'
          : 'border border-fd-border bg-fd-card hover:bg-fd-accent',
      )}
    >
      {children}
    </Link>
  );
}

function BrowserFrame({ url, children }: { url: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-fd-border bg-fd-card shadow-2xl shadow-black/10 dark:shadow-black/50">
      <div className="flex items-center gap-2 border-b border-fd-border px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-fd-border" />
        <span className="size-2.5 rounded-full bg-fd-border" />
        <span className="size-2.5 rounded-full bg-fd-border" />
        <span className="ml-3 truncate rounded-md bg-fd-muted px-3 py-0.5 font-mono text-xs text-fd-muted-foreground">
          {url}
        </span>
      </div>
      {children}
    </div>
  );
}

function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
      className="inline-flex items-center gap-1 text-sm font-semibold text-brand-ink hover:underline"
    >
      {children} <ArrowRight className="size-4" />
    </Link>
  );
}

/* ---------- hero ---------- */

function Hero() {
  return (
    <div className="relative overflow-hidden">
      {/* forge glow + grid */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-40 h-[560px] sm:h-[720px] bg-[radial-gradient(ellipse_at_top,rgba(255,101,0,0.18),transparent_60%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_70%)] bg-[linear-gradient(to_right,var(--color-fd-border)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-fd-border)_1px,transparent_1px)] bg-[size:56px_56px] opacity-50"
      />

      <Section className="relative pt-20 pb-16 text-center sm:pt-28">
        <Link
          href={`${productRepoUrl}/releases`}
          target="_blank"
          rel="noreferrer"
          className="mb-8 inline-flex items-center gap-2 rounded-full border border-fd-border bg-fd-card/80 px-3 py-1 text-xs font-medium text-fd-muted-foreground backdrop-blur hover:text-fd-foreground"
        >
          <span className="rounded-full bg-brand-soft px-2 py-0.5 font-mono text-brand-ink">v{currentVersion}</span>
          Open source · MIT · Self-hosted
          <ArrowRight className="size-3" />
        </Link>

        <h1 className="mx-auto max-w-4xl font-display text-5xl font-extrabold tracking-tight text-balance sm:text-6xl lg:text-7xl">
          Your whole forge, <span className="text-brand">in one binary.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-fd-muted-foreground text-pretty sm:text-xl">
          Git hosting, code review, issues, CI/CD, a container registry and Pages, written in Rust and running next to
          Postgres. Bring your pipelines and runners, import your projects, and keep your team&apos;s workflow on your
          own servers.
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <ButtonLink href={quickStartUrl}>
            Get started <ArrowRight className="size-4" />
          </ButtonLink>
          <ButtonLink href={productRepoUrl} variant="secondary">
            <GitHubIcon /> Star on GitHub
          </ButtonLink>
        </div>
      </Section>

      <Section className="relative pb-20">
        <BrowserFrame url="git.example.com/acme/shop">
          <Screenshot name="code" alt="A repository in Forgust" className="h-auto w-full" />
        </BrowserFrame>
      </Section>
    </div>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
      <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.2.8.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1 .9 2.2v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3" />
    </svg>
  );
}

/* ---------- stats ---------- */

const stats = [
  { value: '1', unit: 'binary', label: 'next to PostgreSQL. No Redis, no sidecars.' },
  { value: '1–4', unit: 'ms', label: 'tree, blame, highlighted file and diff (p95)' },
  { value: '1–5', unit: 'ms', label: 'first diff page of a 1,000-file merge request' },
  { value: '9–20', unit: 'ms', label: 'code search in a 2,000-file repository' },
];

function Stats() {
  return (
    <div className="border-y border-fd-border bg-fd-card/50">
      <Section className="grid grid-cols-2 divide-fd-border lg:grid-cols-4 lg:divide-x">
        {stats.map((s) => (
          <div key={s.label} className="px-2 py-8 lg:px-8">
            <p className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {s.value}
              <span className="ml-1 text-lg font-semibold text-brand-ink">{s.unit}</span>
            </p>
            <p className="mt-1 text-sm text-fd-muted-foreground">{s.label}</p>
          </div>
        ))}
      </Section>
    </div>
  );
}

/* ---------- highlights ---------- */

function Highlights() {
  return (
    <Section id="highlights" className="space-y-28 py-24">
      <SectionTitle eyebrow="Highlights" title="What you will not find in another forge.">
        The parts of Forgust that change a team&apos;s day, shown with the real thing where a web page can carry it.
      </SectionTitle>
      <SmartView />
      <Runners />
      {screenshots.map((s, i) => (
        <div key={s.title} className="grid grid-cols-1 items-center gap-10 lg:grid-cols-5 lg:gap-14">
          <div className={cn('lg:col-span-2', i % 2 === 0 && 'lg:order-2')}>
            <Eyebrow>{s.eyebrow}</Eyebrow>
            <h3 className="font-display text-3xl font-bold tracking-tight text-balance">{s.title}</h3>
            <p className="mt-4 text-fd-muted-foreground text-pretty">{s.body}</p>
          </div>
          <div className={cn('lg:col-span-3', i % 2 === 0 && 'lg:order-1')}>
            <BrowserFrame url={s.url}>
              <Screenshot name={s.screenshot} alt={s.title} className="h-auto w-full" />
            </BrowserFrame>
          </div>
        </div>
      ))}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {cards.map((c) => (
          <div key={c.title} className="rounded-xl border border-fd-border bg-fd-card p-8">
            <span className="mb-5 flex size-10 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
              <c.icon className="size-5" />
            </span>
            <Eyebrow>{c.eyebrow}</Eyebrow>
            <h3 className="font-display text-2xl font-bold tracking-tight text-balance">{c.title}</h3>
            <p className="mt-4 text-fd-muted-foreground text-pretty">{c.body}</p>
            <ul className="mt-6 space-y-2 text-sm text-fd-muted-foreground">
              {c.items.map((item) => (
                <li key={item} className="flex gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-brand-ink" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}

const cards = [
  {
    icon: Sparkles,
    eyebrow: 'AI review',
    title: 'A second reviewer, one click away.',
    body: 'Ask for a review on a merge request and a bot comments on the diff, with the model you choose. It runs in CI with the reviewer image released with Forgust, and stays off until an administrator sets the endpoint the code is sent to.',
    items: [
      'Any OpenAI-compatible endpoint: a local model works',
      'Each comment checked against the diff before it is posted',
      'Some come with a change to apply in one click',
      'The bot comments, it never approves',
    ],
  },
  {
    icon: RefreshCw,
    eyebrow: 'Dependency updates',
    title: 'Renovate, with nothing to set up.',
    body: 'Renovate is built in: a switch per project, with a default per group, and the merge requests arrive. No bot account to create, no token to rotate, no pipeline to maintain.',
    items: [
      'A short-lived token per run, scoped to the one project',
      'Host rules for private registries, stored encrypted',
      'Status, log and "Run now" in the project',
      'Security alerts link to the merge request that fixes them',
    ],
  },
];

function SmartView() {
  return (
    <div>
      <div className="grid grid-cols-1 gap-x-14 gap-y-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Eyebrow>Smart View</Eyebrow>
          <h3 className="font-display text-3xl font-bold tracking-tight text-balance">
            What are the pieces, and who do I ask?
          </h3>
        </div>
        <div className="lg:col-span-3">
          <p className="text-fd-muted-foreground text-pretty">
            The Smart View shows a repository as blocks: packages, images, services, database schemas, Helm charts,
            Kubernetes, Ansible, Terraform, the CI. It finds what each one needs and who knows it from the manifests and
            the Git history, with nothing to set up, and maps each new commit of the default branch and of open merge
            requests on your runners.
          </p>
        </div>
      </div>

      {/* wider than the text column: the map needs the room */}
      <div className="mt-10 lg:relative lg:left-1/2 lg:w-[min(100vw-4rem,1520px)] lg:-translate-x-1/2">
        <BrowserFrame url="assay view · github.com/forgust-dev/forgust">
          <SmartViewFrame src="/smart-view/forgust.html" title="The Smart View of the Forgust repository" />
        </BrowserFrame>
      </div>
    </div>
  );
}

function Runners() {
  return (
    <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-5 lg:gap-14">
      <div className="min-w-0 lg:col-span-2">
        <Eyebrow>Runners</Eyebrow>
        <h3 className="font-display text-3xl font-bold tracking-tight text-balance">
          Keep your pipelines. Keep your runners.
        </h3>
        <p className="mt-4 text-fd-muted-foreground text-pretty">
          Forgust speaks the GitLab Runner protocol. Register the stock{' '}
          <code className="font-mono text-sm">gitlab-runner</code> with a token from Admin &gt; Runners, and your{' '}
          <code className="font-mono text-sm">.gitlab-ci.yml</code> files run unchanged within a documented subset.
          Anything outside it fails with a clear error, never silently.
        </p>
        <ul className="mt-6 space-y-2 text-sm text-fd-muted-foreground">
          {[
            'Any executor; Docker is the tested one',
            'Schedules, manual and delayed jobs, child pipelines',
            'resource_group, id_tokens, environments, Pages',
            '24–40 ms from pipeline created to job picked up',
          ].map((item) => (
            <li key={item} className="flex gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-brand-ink" />
              {item}
            </li>
          ))}
        </ul>
      </div>
      <div className="min-w-0 lg:col-span-3">
        <BrowserFrame url="git.example.com/acme/shop/-/pipelines/20">
          <Screenshot name="pipeline" alt="A pipeline in Forgust" className="h-auto w-full" />
        </BrowserFrame>
      </div>
    </div>
  );
}

const screenshots = [
  {
    eyebrow: 'Code review',
    title: 'Review at the speed of your keyboard.',
    body: 'Move through files with j and k, comment with c, apply a suggestion in one click. Stacked merge requests and merge trains keep large changes moving, merge checks gather the pipeline, approvals, open threads and security findings in one place, and auto-merge lands it once every check passes.',
    screenshot: 'diff',
    url: 'git.example.com/acme/shop/-/merge_requests/42/diffs',
  },
  {
    eyebrow: 'Security scanning',
    title: 'Findings where the code changes.',
    body: 'Built-in scanners for code, secrets, dependencies, containers and infrastructure as code feed a Security tab, merge request checks and alerts. Their vulnerability databases can live on the server, for installs without internet access. No extra license tier, no separate product.',
    screenshot: 'security',
    url: 'git.example.com/acme/shop/-/security',
  },
];

/* ---------- features ---------- */

const features = [
  {
    icon: GitMerge,
    title: 'Code',
    items: [
      'Git over HTTP and SSH, LFS with file locking',
      'Fast tree, blame, history and compare',
      'Code search with regular expressions',
      'Protected branches, push rules, signed commits',
    ],
  },
  {
    icon: GitPullRequestArrow,
    title: 'Code review',
    items: [
      'Threaded line and multi-line comments',
      'One-click suggestions, approvals, CODEOWNERS',
      'Stacked merge requests and merge trains',
      'Optional AI review with any OpenAI-compatible model',
    ],
  },
  {
    icon: KanbanSquare,
    title: 'Planning',
    items: [
      'Issues with labels, milestones and templates',
      'Confidential issues and internal notes',
      'Mentions, references and a Home of what waits for you',
      'Live notification inbox, per-kind email switches',
    ],
  },
  {
    icon: Workflow,
    title: 'CI/CD',
    items: [
      'Your .gitlab-ci.yml on GitLab Runner, unchanged',
      'Stages, needs graphs, live logs, JUnit reports',
      'Environments, Pages and a container registry',
      'Built-in Renovate, no bot account to set up',
    ],
  },
  {
    icon: ShieldCheck,
    title: 'Security',
    items: [
      'Scanners for code, secrets, dependencies, containers, IaC',
      'An SBOM of each new tag, attached to its release',
      'OIDC, passkeys, two-factor with recovery codes',
      'Signed releases, strict CSP, image proxy, rate limits',
    ],
  },
  {
    icon: Plug,
    title: 'Integrations',
    items: [
      'Import from GitLab, GitHub, Gitea and Forgejo, with a dry run',
      'Repository mirrors, pulled or pushed',
      'Webhooks for Slack, Discord, Matrix, Teams…',
      'An MCP server for AI assistants, with OAuth',
    ],
  },
];

function Features() {
  return (
    <div className="border-t border-fd-border bg-fd-card/40">
      <Section id="features" className="py-24">
        <SectionTitle eyebrow="Everything in the box" title="And everything you expect from a forge.">
          From the first push to the deployment, without stitching together five services and their databases.
        </SectionTitle>
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-fd-border bg-fd-border sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="flex flex-col bg-fd-card p-6">
              <div className="mb-4 flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
                  <f.icon className="size-5" />
                </span>
                <h3 className="font-display text-lg font-semibold">{f.title}</h3>
              </div>
              <ul className="space-y-2 text-sm text-fd-muted-foreground">
                {f.items.map((item) => (
                  <li key={item} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-brand-ink" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-fd-muted-foreground">
          Missing a feature? <TextLink href="/roadmap">See the roadmap</TextLink>
        </p>
      </Section>
    </div>
  );
}

/* ---------- performance ---------- */

const perf = [
  ['Repository tree, highlighted 2,000-line file, commit diff, blame', '1–4 ms'],
  ['Merge request page and first diff page of a 1,000-file merge request', '1–5 ms'],
  ['Issue list and issue page in a project with 2,000 issues', '3–8 ms'],
  ['ls-refs with a prefix on a repository with 1M refs', '3 ms'],
  ['Code search in a 2,000-file repository', '9–20 ms'],
  ['Code search in the Linux kernel, 97,000 files', '30–150 ms'],
  ['Pipeline created → job picked up by a runner', '24–40 ms'],
];

function Performance() {
  return (
    <Section id="performance" className="py-24">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <SectionTitle eyebrow="Performance" title="Fast because it is small.">
            Rust, axum and gitoxide for hot reads, one process and one database. Measured p95 with one client on a
            12-vCPU development machine, release build.
          </SectionTitle>
          <p className="-mt-6 text-sm text-fd-muted-foreground">
            The one target still missed: pushing a branch to a 1M-ref repository (3.1 s against 300 ms).
          </p>
        </div>
        <div className="overflow-hidden rounded-xl border border-fd-border bg-fd-card lg:col-span-3">
          <table className="w-full text-sm">
            <tbody>
              {perf.map(([what, time]) => (
                <tr key={what} className="border-b border-fd-border last:border-0">
                  <td className="px-5 py-4 text-fd-muted-foreground">{what}</td>
                  <td className="px-5 py-4 text-right font-mono font-semibold whitespace-nowrap text-brand-ink">
                    {time}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Section>
  );
}

/* ---------- final CTA ---------- */

function FinalCta() {
  return (
    <Section className="pb-24">
      <div className="relative overflow-hidden rounded-2xl bg-[#1c1915] px-6 py-16 text-center text-white sm:px-16 dark:border dark:border-fd-border dark:bg-fd-card">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -bottom-32 h-80 bg-[radial-gradient(ellipse_at_bottom,rgba(255,101,0,0.35),transparent_65%)]"
        />
        <Boxes className="relative mx-auto mb-6 size-10 text-brand" />
        <h2 className="relative mx-auto max-w-2xl font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          Up and running in five minutes.
        </h2>
        <p className="relative mx-auto mt-4 max-w-xl text-white/70">
          One container, one Postgres. Signed images for amd64 and arm64, with an SBOM. Forgust is young, at{' '}
          {currentVersion}, and built for private teams first: the roadmap says what is not there yet.
        </p>
        <div className="relative mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href={quickStartUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-[#0d0e12] hover:opacity-90"
          >
            Read the quick start <ArrowRight className="size-4" />
          </Link>
          <Link
            href="/roadmap"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/20 px-5 text-sm font-semibold hover:bg-white/10"
          >
            See the roadmap
          </Link>
        </div>
      </div>
    </Section>
  );
}
