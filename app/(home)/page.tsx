import {
  ArrowRight,
  Boxes,
  Check,
  GitMerge,
  GitPullRequestArrow,
  KanbanSquare,
  Plug,
  ShieldCheck,
  Terminal,
  Workflow,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Screenshot } from '@/components/logo';
import { cn } from '@/lib/cn';
import { currentVersion, productRepoUrl } from '@/lib/shared';

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      <Hero />
      <Stats />
      <Features />
      <Showcase />
      <Performance />
      <Status />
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

function BrowserFrame({ name, alt, url }: { name: string; alt: string; url: string }) {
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
      <Screenshot name={name} alt={alt} className="h-auto w-full" />
    </div>
  );
}

/* ---------- hero ---------- */

function Hero() {
  return (
    <div className="relative overflow-hidden">
      {/* forge glow + grid */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-40 h-[640px] bg-[radial-gradient(ellipse_at_top,rgba(255,101,0,0.18),transparent_60%)]"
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
          <ButtonLink href="/docs/getting-started/quick-start">
            Get started <ArrowRight className="size-4" />
          </ButtonLink>
          <ButtonLink href={productRepoUrl} variant="secondary">
            <GitHubIcon /> Star on GitHub
          </ButtonLink>
        </div>

        <div className="mx-auto mt-10 flex max-w-md items-center gap-3 rounded-lg border border-fd-border bg-fd-card px-4 py-3 text-left font-mono text-sm">
          <Terminal className="size-4 shrink-0 text-brand" />
          <code className="truncate">
            <span className="text-fd-muted-foreground">$</span> docker compose up -d
          </code>
        </div>
      </Section>

      <Section className="relative pb-20">
        <BrowserFrame name="code" alt="A repository in Forgust" url="git.example.com/acme/shop" />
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
  { value: '7–11', unit: 'ms', label: 'tree, blame, highlighted file and diff (p95)' },
  { value: '9', unit: 'ms', label: 'first diff page of a 1,000-file merge request' },
  { value: '24–40', unit: 'ms', label: 'from pipeline created to job picked up' },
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

/* ---------- features ---------- */

const features = [
  {
    icon: GitMerge,
    title: 'Code',
    href: '/docs/guides/repositories',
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
    href: '/docs/guides/merge-requests',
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
    href: '/docs/guides/issues',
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
    href: '/docs/ci-cd',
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
    href: '/docs/security',
    items: [
      'Scanners for code, secrets, dependencies, containers, IaC',
      'OIDC, passkeys, two-factor with recovery codes',
      'Strict CSP, image proxy, rate limits',
      'Signed releases with an SBOM',
    ],
  },
  {
    icon: Plug,
    title: 'Integrations',
    href: '/docs/integrations',
    items: [
      'Import from GitLab and GitHub, with a dry run',
      'Webhooks for Slack, Discord, Matrix, Teams…',
      'A GitLab-compatible /api/v4: Renovate and glab work',
      'An MCP server for AI assistants, with OAuth',
    ],
  },
];

function Features() {
  return (
    <Section id="features" className="py-24">
      <SectionTitle eyebrow="Everything in the box" title="One forge for the whole lifecycle.">
        From the first push to the deployment, without stitching together five services and their databases.
      </SectionTitle>
      <div className="grid gap-px overflow-hidden rounded-xl border border-fd-border bg-fd-border sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f) => (
          <Link
            key={f.title}
            href={f.href}
            className="group flex flex-col bg-fd-card p-6 transition-colors hover:bg-fd-accent/60"
          >
            <div className="mb-4 flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
                <f.icon className="size-5" />
              </span>
              <h3 className="font-display text-lg font-semibold">{f.title}</h3>
              <ArrowRight className="ml-auto size-4 -translate-x-1 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" />
            </div>
            <ul className="space-y-2 text-sm text-fd-muted-foreground">
              {f.items.map((item) => (
                <li key={item} className="flex gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-brand-ink" />
                  {item}
                </li>
              ))}
            </ul>
          </Link>
        ))}
      </div>
    </Section>
  );
}

/* ---------- showcase ---------- */

const showcase = [
  {
    eyebrow: 'Code review',
    title: 'Review at the speed of your keyboard.',
    body: 'Move through files with j and k, comment with c, apply a suggestion in one click. Merge checks gather the pipeline, approvals, open threads and security findings in one place, and auto-merge lands it once every check passes.',
    screenshot: 'diff',
    url: 'git.example.com/acme/shop/-/merge_requests/42/diffs',
    href: '/docs/guides/merge-requests',
  },
  {
    eyebrow: 'CI/CD',
    title: 'Keep your pipelines. Keep your runners.',
    body: 'Point your GitLab Runners at Forgust and your .gitlab-ci.yml files run unchanged within a documented subset. Anything outside it fails with a clear error, never silently. Schedules, manual and delayed jobs, child pipelines, resource groups and id_tokens included.',
    screenshot: 'pipeline',
    url: 'git.example.com/acme/shop/-/pipelines/20',
    href: '/docs/ci-cd/gitlab-ci-compatibility',
  },
  {
    eyebrow: 'Security',
    title: 'Findings where the code changes.',
    body: 'Built-in scanners for code, secrets, dependencies, containers and infrastructure as code feed a Security tab, merge request checks and alerts. No extra license tier, no separate product.',
    screenshot: 'security',
    url: 'git.example.com/acme/shop/-/security',
    href: '/docs/security/scanners',
  },
];

function Showcase() {
  return (
    <div className="border-t border-fd-border bg-fd-card/40">
      <Section className="space-y-28 py-24">
        {showcase.map((s, i) => (
          <div key={s.title} className="grid items-center gap-10 lg:grid-cols-5 lg:gap-14">
            <div className={cn('lg:col-span-2', i % 2 === 1 && 'lg:order-2')}>
              <Eyebrow>{s.eyebrow}</Eyebrow>
              <h3 className="font-display text-3xl font-bold tracking-tight text-balance">{s.title}</h3>
              <p className="mt-4 text-fd-muted-foreground text-pretty">{s.body}</p>
              <Link
                href={s.href}
                className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-brand-ink hover:underline"
              >
                Read the docs <ArrowRight className="size-4" />
              </Link>
            </div>
            <div className={cn('lg:col-span-3', i % 2 === 1 && 'lg:order-1')}>
              <BrowserFrame name={s.screenshot} alt={s.title} url={s.url} />
            </div>
          </div>
        ))}
      </Section>
    </div>
  );
}

/* ---------- performance ---------- */

const perf = [
  ['Repository tree, highlighted 2,000-line file, commit diff, blame', '7–11 ms'],
  ['Merge request page and first diff page of a 1,000-file merge request', '9 ms'],
  ['ls-refs with a prefix on a repository with 1M refs', '13 ms'],
  ['Code search in a 2,000-file repository', '15–25 ms'],
  ['Code search in the Linux kernel, 97,000 files', '40–250 ms'],
  ['Pipeline created → job picked up by a runner', '24–40 ms'],
];

function Performance() {
  return (
    <Section id="performance" className="py-24">
      <div className="grid gap-12 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <SectionTitle eyebrow="Performance" title="Fast because it is small.">
            Rust, axum and gitoxide for hot reads, one process and one database. Measured p95 with one client on an
            8-vCPU machine, release build.
          </SectionTitle>
          <p className="-mt-6 text-sm text-fd-muted-foreground">
            The one target still missed: pushing a branch to a 1M-ref repository (7 s against 300 ms).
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

/* ---------- status ---------- */

const notYet = [
  'Forks and merge requests from forks',
  'Wikis and snippets',
  'Package registries',
  'Push and pull mirroring',
  'Issue boards',
  'SAML or LDAP sign-in',
];

function Status() {
  return (
    <div className="border-t border-fd-border bg-fd-card/40">
      <Section className="grid gap-12 py-24 lg:grid-cols-2">
        <div>
          <SectionTitle
            eyebrow="Honest status"
            title={`Young, at ${currentVersion}, and built for private teams first.`}
          >
            Forgust already runs a team&apos;s day: code, review, planning and CI. Here is what it does not do yet, so
            you can decide today rather than after a migration.
          </SectionTitle>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/docs/project/roadmap" variant="secondary">
              See the roadmap
            </ButtonLink>
          </div>
        </div>
        <ul className="grid content-start gap-3 sm:grid-cols-2">
          {notYet.map((item) => (
            <li
              key={item}
              className="flex items-center gap-3 rounded-lg border border-dashed border-fd-border bg-fd-background px-4 py-3 text-sm"
            >
              <span className="size-1.5 rounded-full bg-fd-muted-foreground/60" />
              {item}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

/* ---------- final CTA ---------- */

function FinalCta() {
  return (
    <Section className="py-24">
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
          One container, one Postgres. Signed images for amd64 and arm64, with an SBOM.
        </p>
        <div className="relative mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/docs/getting-started/quick-start"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-[#0d0e12] hover:opacity-90"
          >
            Read the quick start <ArrowRight className="size-4" />
          </Link>
          <Link
            href="/docs/getting-started/installation"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/20 px-5 text-sm font-semibold hover:bg-white/10"
          >
            Deploy to production
          </Link>
        </div>
      </div>
    </Section>
  );
}
