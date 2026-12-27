import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ArrowRight,
  Boxes,
  Check,
  GitMerge,
  Import,
  type LucideIcon,
  MousePointerClick,
  Plug,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Workflow,
} from 'lucide-react';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { AppFrame } from '@/components/app-frame';
import { BrowserFrame } from '@/components/browser-frame';
import { CopyButton } from '@/components/copy-button';
import { Screenshot } from '@/components/logo';
import { PathNav } from '@/components/path-nav';
import { Reveal } from '@/components/reveal';
import { ScreenshotTabs, type ScreenshotView } from '@/components/screenshot-tabs';
import { cn } from '@/lib/cn';
import { forgeBench } from '@/lib/forge-bench';
import { getStars } from '@/lib/github';
import { currentVersion, gitConfig, productRepoUrl, quickStartUrl } from '@/lib/shared';

const siteRepoUrl = `https://github.com/${gitConfig.user}/${gitConfig.repo}`;

/** The pages scripts/gen-app-demo.sh recorded: the live demos open on two of them. */
const demoPages: string[] = JSON.parse(
  readFileSync(join(process.cwd(), 'public/app-demo/recording.json'), 'utf8'),
).pages;
/** The pipeline the live pipeline opens on: the first page recorded, whose number each seed decides. */
const demoPipeline = demoPages[0];
/** The Smart View the live Smart View opens on: its main parts. */
const demoSmartView = demoPages.find((page) => page.endsWith('/-/smart_view')) ?? demoPipeline;

export default async function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      <Hero stars={await getStars()} />
      <Stats />
      <Path />
      <Features />
      <Compare />
      <Bring />
      <FinalCta />
    </main>
  );
}

/* ---------- building blocks ---------- */

/** As wide as the navigation bar: its `--fd-layout-width` and its padding. */
function Section({ id, className, children }: { id?: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={cn('mx-auto w-full max-w-(--fd-layout-width) px-4', className)}>
      {children}
    </section>
  );
}

/** Above the title of a section of the page. */
function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="mb-4 flex items-center gap-3 font-mono text-sm font-medium tracking-wider text-brand-ink uppercase">
      <span aria-hidden className="h-px w-8 bg-brand" />
      {children}
    </p>
  );
}

function SectionTitle({
  eyebrow,
  title,
  className = 'mb-16',
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  /** The room under it. */
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Reveal className={cn('max-w-3xl', className)}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="font-display text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">{title}</h2>
      {children && <p className="mt-4 text-lg text-fd-muted-foreground text-pretty">{children}</p>}
    </Reveal>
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
        'inline-flex h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold whitespace-nowrap transition-colors',
        variant === 'primary'
          ? 'bg-fd-foreground text-fd-background hover:opacity-90 dark:bg-brand dark:text-fd-background'
          : 'border border-fd-border bg-fd-card hover:bg-fd-accent',
      )}
    >
      {children}
    </Link>
  );
}

/** A line as wide as the section with a label in its middle: what comes under it is another matter. */
function Divider({ children }: { children: ReactNode }) {
  return (
    <Reveal className="mb-12 flex items-center gap-4">
      <span aria-hidden className="h-px flex-1 bg-fd-border" />
      <h3 className="font-mono text-xs font-medium tracking-wider text-fd-muted-foreground uppercase">{children}</h3>
      <span aria-hidden className="h-px flex-1 bg-fd-border" />
    </Reveal>
  );
}

/** Buttons side by side, each as wide as the widest; one under the other where they would not fit. */
const sameWidth = 'mx-auto grid w-fit max-w-full grid-cols-1 gap-3 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none';

function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-ink hover:underline">
      {children} <ArrowRight className="size-4" />
    </Link>
  );
}

function CheckList({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={cn('space-y-2 text-sm text-fd-muted-foreground', className)}>
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <Check className="mt-0.5 size-4 shrink-0 text-brand-ink" />
          {item}
        </li>
      ))}
    </ul>
  );
}

/** Under a frame whose content is the real thing, to use: an invitation to. */
function LiveHint({ children }: { children: ReactNode }) {
  return (
    <p className="mt-4 flex items-start justify-center gap-2 text-sm text-fd-muted-foreground">
      <MousePointerClick className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden />
      <span className="text-pretty">{children}</span>
    </p>
  );
}

/* ---------- hero ---------- */

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

function Hero({ stars }: { stars: number | null }) {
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
          className="rise mb-8 inline-flex items-center gap-2 rounded-full border border-fd-border bg-fd-card/80 px-3 py-1 text-xs font-medium text-fd-muted-foreground backdrop-blur hover:text-fd-foreground"
        >
          <span className="rounded-full bg-brand-soft px-2 py-0.5 font-mono text-brand-ink">v{currentVersion}</span>
          Open source · MIT · Self-hosted
          <ArrowRight className="size-3" />
        </Link>

        <h1 className="rise mx-auto max-w-4xl [--rise-delay:80ms] font-display text-5xl font-extrabold tracking-tight text-balance sm:text-6xl lg:text-7xl">
          Your whole forge, <span className="text-brand">in one binary.</span>
        </h1>
        <p className="rise mx-auto mt-6 max-w-2xl [--rise-delay:160ms] text-lg text-fd-muted-foreground text-pretty sm:text-xl">
          Git hosting, code review, issues, CI/CD, a container registry and Pages, written in Rust and running next to
          Postgres. Import your projects, run their pipelines on machines of yours, and keep your team&apos;s workflow
          on your own servers.
        </p>

        {/* both as wide as the wider one; one under the other on a phone */}
        <div className={cn('rise mt-10 [--rise-delay:240ms]', sameWidth)}>
          <ButtonLink href={quickStartUrl}>
            Get started <ArrowRight className="size-4" />
          </ButtonLink>
          <ButtonLink href={productRepoUrl} variant="secondary">
            <GitHubIcon /> Star on GitHub
            {stars !== null && (
              <span className="-mr-1 inline-flex items-center gap-1 rounded-md bg-fd-muted px-2 py-0.5 font-mono text-xs tabular-nums">
                <Star className="size-3 fill-brand text-brand" aria-hidden />
                {compact.format(stars)}
                <span className="sr-only"> stars</span>
              </span>
            )}
          </ButtonLink>
        </div>
      </Section>

      <Section className="rise relative pb-20 [--rise-delay:360ms]">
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

/** What sets Forgust apart, in three numbers; its timings next to other forges are further down. */
const stats = [
  { value: '1', unit: 'binary', label: 'next to PostgreSQL. No Redis, no sidecars.' },
  { value: '0', unit: 'inbound ports', label: 'on your runners: they connect to Forgust, and jobs come at once' },
  { value: '4', unit: 'importers', label: 'from GitLab, GitHub, Gitea and Forgejo' },
];

function Stats() {
  return (
    <div className="border-y border-fd-border bg-fd-card/50">
      <Section className="grid grid-cols-1 divide-fd-border max-sm:divide-y sm:grid-cols-3 sm:divide-x">
        {stats.map((s) => (
          <div key={s.label} className="px-2 py-8 max-sm:py-6 sm:px-6 lg:px-8">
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

/* ---------- the path ---------- */

/** What a team does with a change, in order: each is a section of the page, and an entry of its bar. */
const steps = [
  { id: 'understand', name: 'Understand' },
  { id: 'plan', name: 'Plan' },
  { id: 'review', name: 'Review' },
  { id: 'check', name: 'Check' },
  { id: 'merge', name: 'Merge' },
  { id: 'ship', name: 'Ship' },
  { id: 'improve', name: 'Improve' },
];

function Path() {
  return (
    <div id="path" className="scroll-mt-14">
      <Section className="pt-24">
        <SectionTitle eyebrow="How it works" title="One change, from the first look to production." className="mb-14">
          Seven steps your team takes every day, in one app. The pictures are of Forgust&apos;s demo, the shop of a
          company named Acme, and two of the steps are the real thing, to click through.
        </SectionTitle>
      </Section>
      <PathNav steps={steps} />
      <Section className="space-y-32 pt-20 pb-24 lg:space-y-44 lg:pt-28">
        <Step id="understand">
          <WideStep
            step="understand"
            title="What are the pieces, and who do I ask?"
            body="The Smart View shows a repository as its main parts, then as blocks, and finds what each one needs, what is broken in it now and who knows it. Click a block to see all three."
            items={[
              'Packages, images, services, database schemas',
              'Helm charts, Kubernetes, Ansible, Terraform, the CI',
              'Its failing jobs, tests, coverage and findings, on each block',
              'Its history, commit by commit, in whole sentences',
              'Mapped again on each commit, with nothing to set up',
              'Code search with regular expressions, across projects',
            ]}
            link={['/docs/guides/smart-view', 'About the Smart View']}
          >
            <AppFrame
              page={demoSmartView}
              drawn=".part-card, .smart-card"
              title="The Smart View of a monorepo in Forgust, with its parts, its blocks and its history"
              url={`git.example.com${demoSmartView}`}
            />
            <LiveHint>
              <strong className="font-semibold text-fd-foreground">Try it:</strong> explore the Smart View of a
              monorepo.
            </LiveHint>
          </WideStep>
        </Step>

        <Step id="plan">
          <RowStep
            step="plan"
            title="Know what to work on next."
            body="An issue says what is wanted, by when and who is on it, and links to the merge request that closes it. Home gathers what waits for you across your projects, so the day starts with a list."
            items={[
              'Labels, milestones, due dates and templates',
              'To-dos when you are assigned, mentioned or asked for a review',
              'Confidential issues and internal notes',
            ]}
            link={['/docs/guides/issues', 'About issues']}
            views={[
              { label: 'Issue', screenshot: 'issue', url: 'git.example.com/acme/shop/-/issues/1' },
              { label: 'All', screenshot: 'issues', url: 'git.example.com/acme/shop/-/issues' },
              { label: 'Home', screenshot: 'home', url: 'git.example.com' },
            ]}
          />
        </Step>

        <Step id="review">
          <RowStep
            step="review"
            title="Review at the speed of your keyboard."
            body="Move through files with j and k, comment with c, and keep large changes moving until they land."
            items={[
              'Suggestions applied in one click',
              'Stacked merge requests, for a large change in small parts',
              'Approvals and CODEOWNERS',
              'What is left before merging, always in view',
            ]}
            link={['/docs/guides/merge-requests', 'About merge requests']}
            views={[
              { label: 'Diff', screenshot: 'diff', url: 'git.example.com/acme/shop/-/merge_requests/2/diffs' },
              { label: 'Overview', screenshot: 'merge-request', url: 'git.example.com/acme/shop/-/merge_requests/2' },
            ]}
            flip
          />
          <Aside
            icon={Sparkles}
            title="A second reviewer, one click away."
            body="Ask for an AI review and a bot comments on the diff, with the model you choose. It stays off until an administrator sets the endpoint the code is sent to."
            items={[
              'Any OpenAI-compatible endpoint: a local model works',
              'Each comment checked against the diff before it is posted',
              'The bot comments, it never approves',
            ]}
          />
        </Step>

        <Step id="check">
          <WideStep
            step="check"
            title="Pipelines you already know how to write."
            body={
              <>
                Workflows live in <code className="font-mono text-sm">.forgust/workflows</code>, in a format that
                borrows from GitLab CI and GitHub Actions, and run on the Forgust runner: one image, registered with one
                command, with no inbound port. Anything Forgust doesn&apos;t support fails with an error that says what
                to write instead, never silently.
              </>
            }
            items={[
              'Docker or rootless Podman, services with health checks',
              'GitHub composite actions and GitLab CI functions, pinned',
              'A workflow checked as you type it, before it runs',
              'One workflow started by the end of another',
              'JUnit and coverage reports in the merge request',
              'Each phase of a job timed: image pull, services, steps',
            ]}
            link={['/docs/ci-cd/workflows', 'About workflows']}
          >
            <AppFrame
              page={demoPipeline}
              title="A pipeline in Forgust, with its graph, its jobs and their logs"
              url={`git.example.com${demoPipeline}`}
            />
            <LiveHint>
              <strong className="font-semibold text-fd-foreground">Try it:</strong> explore the CI interface.
            </LiveHint>
          </WideStep>
          <div className="mt-20 lg:mt-28">
            <RowStep
              title="Security findings where the code changes."
              body="Built-in scanners feed a Security tab, merge request checks and alerts. No extra license tier, no separate product."
              items={[
                'Code, secrets, dependencies, containers, infrastructure as code',
                'Vulnerability databases on the server, for installs without internet access',
                'An SBOM of each new tag, attached to its release',
              ]}
              views={[{ label: 'Security', screenshot: 'security', url: 'git.example.com/acme/shop/-/security' }]}
            />
          </div>
        </Step>

        <Step id="merge">
          <WideStep
            step="merge"
            title="See what is about to land, and on what."
            body="The commit tree draws a branch with what is on its way in: the open merge requests, the next one first, above the commits that are merged and the line where production stands. Review and merge from there."
            items={[
              'How many checks each merge request has left',
              'Those that can’t land together, because they conflict',
              'What production doesn’t have yet',
              'Merge trains: tested together, merged in order',
              'Auto-merge once every check passes',
              'Any two branches, tags or commits compared',
            ]}
            link={['/docs/guides/repositories#commits', 'About the commit tree']}
          >
            <Shots
              alt="The commits of a branch in Forgust"
              views={[
                {
                  label: 'Tree',
                  screenshot: 'commits-tree',
                  url: 'git.example.com/acme/shop/-/commits/main?view=tree',
                },
                { label: 'List', screenshot: 'commits', url: 'git.example.com/acme/shop/-/commits/main?view=list' },
                { label: 'Compare', screenshot: 'compare', url: 'git.example.com/acme/shop/-/compare/v1.0.0...main' },
              ]}
            />
          </WideStep>
        </Step>

        <Step id="ship">
          <RowStep
            step="ship"
            title="Is it in production yet?"
            body="Once merged, a merge request says how far its change got: its release, staging, production, each with its date. So does the issue it closed."
            items={[
              'Environments, with who deployed what, and since when',
              'Releases, with their notes, their files and what isn’t released yet',
              'A registry for container images, and one for Python packages',
              'Forgust Pages, for a site built by a pipeline',
            ]}
            link={['/docs/ci-cd/environments', 'About environments']}
            views={[
              { label: 'Merged', screenshot: 'merged', url: 'git.example.com/acme/shop/-/merge_requests/17' },
              { label: 'Releases', screenshot: 'releases', url: 'git.example.com/acme/shop/-/releases' },
              { label: 'Python', screenshot: 'package', url: 'git.example.com/acme/shop/-/python_packages' },
            ]}
            flip
          />
        </Step>

        <Step id="improve">
          <RowStep
            step="improve"
            title="See how the work moves, and what slows it."
            body="Each project and group shows how fast issues get an answer and merge requests a review, how often it releases, and how its pipelines hold up, over 30 days, 90 days or a year."
            items={[
              'Time to first response, first review and merge',
              'Success rate, failing and slowest jobs, time waiting for a runner',
              'Coverage of the default branch, per day and per job',
              'Exported to Prometheus, per project',
            ]}
            link={['/docs/guides/analytics', 'About analytics']}
            views={[
              { label: 'Health', screenshot: 'analytics-health', url: 'git.example.com/acme/shop/-/analytics' },
              { label: 'CI', screenshot: 'analytics', url: 'git.example.com/acme/shop/-/analytics/ci' },
            ]}
          />
          <Aside
            icon={RefreshCw}
            title="The upkeep, done by bots."
            body="Renovate is built in: a switch per project, and the merge requests that update its dependencies arrive. No bot account to create, no token to rotate, no pipeline to maintain."
            items={[
              'A short-lived token per run, scoped to the one project',
              'Security alerts link to the merge request that fixes them',
              'A merged fix carried to older releases with /backport',
            ]}
          />
        </Step>
      </Section>
    </div>
  );
}

/** A step of the path: where its entry in the bar leads, under the two bars. */
function Step({ id, children }: { id: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-36">
      {children}
    </section>
  );
}

/** The number and the name of a step, as in the bar. */
function StepLabel({ step }: { step: string }) {
  const index = steps.findIndex((s) => s.id === step);
  return (
    <p className="mb-4 flex items-center gap-3 text-sm font-medium text-brand-ink">
      <span className="flex size-7 items-center justify-center rounded-full bg-brand-soft font-mono text-xs">
        {index + 1}
      </span>
      {steps[index].name}
    </p>
  );
}

type StepText = {
  /** The step it opens; none for what comes second in one. */
  step?: string;
  title: string;
  body: ReactNode;
  items: string[];
  /** The page of the docs that says more, and its text. */
  link?: [href: string, text: string];
};

const stepTitle = 'font-display text-2xl font-bold tracking-tight text-balance sm:text-3xl';

/** Its text over what it shows, which has the whole width. */
function WideStep({ step, title, body, items, link, children }: StepText & { children: ReactNode }) {
  return (
    <Reveal>
      <div className="grid grid-cols-1 gap-x-14 gap-y-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          {step && <StepLabel step={step} />}
          <h3 className={stepTitle}>{title}</h3>
          {link && (
            <p className="mt-4">
              <TextLink href={link[0]}>{link[1]}</TextLink>
            </p>
          )}
        </div>
        <div className="lg:col-span-3">
          <p className="text-fd-muted-foreground text-pretty">{body}</p>
          <CheckList className="mt-6 grid gap-x-8 gap-y-2 space-y-0 sm:grid-cols-2" items={items} />
        </div>
      </div>
      <div className="mt-10">{children}</div>
    </Reveal>
  );
}

/** Its text on one side, its screenshots on the other. */
function RowStep({
  step,
  title,
  body,
  items,
  link,
  views,
  flip,
}: StepText & {
  views: ScreenshotView[];
  /** The screenshots first. */
  flip?: boolean;
}) {
  return (
    <Reveal className="grid grid-cols-1 items-center gap-10 lg:grid-cols-5 lg:gap-14">
      <div className={cn('min-w-0 lg:col-span-2', flip && 'lg:order-2')}>
        {step && <StepLabel step={step} />}
        <h3 className={stepTitle}>{title}</h3>
        <p className="mt-4 text-fd-muted-foreground text-pretty">{body}</p>
        <CheckList items={items} className="mt-6" />
        {link && (
          <p className="mt-6">
            <TextLink href={link[0]}>{link[1]}</TextLink>
          </p>
        )}
      </div>
      <div className={cn('min-w-0 lg:col-span-3', flip && 'lg:order-1')}>
        <Shots views={views} alt={title} />
      </div>
    </Reveal>
  );
}

/** Screenshots in a browser window, with tabs in its bar when there are several: those in public/screenshots. */
function Shots({ views, alt }: { views: ScreenshotView[]; alt: string }) {
  const shown = views.filter((v) => existsSync(join(process.cwd(), `public/screenshots/${v.screenshot}-light.webp`)));
  if (shown.length > 1) return <ScreenshotTabs views={shown} alt={alt} />;
  return (
    <BrowserFrame url={shown[0].url}>
      <Screenshot name={shown[0].screenshot} alt={alt} className="h-auto w-full" />
    </BrowserFrame>
  );
}

/** What helps with a step without being one: a card under it. */
function Aside({ icon: Icon, title, body, items }: { icon: LucideIcon; title: string; body: string; items: string[] }) {
  return (
    <Reveal className="mt-14 grid gap-x-14 gap-y-6 rounded-xl border border-fd-border bg-fd-card p-6 sm:p-8 lg:grid-cols-5">
      <div className="lg:col-span-3">
        <h4 className="flex items-center gap-3 font-display text-xl font-bold tracking-tight">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
            <Icon className="size-5" />
          </span>
          {title}
        </h4>
        <p className="mt-4 text-fd-muted-foreground text-pretty">{body}</p>
      </div>
      <CheckList items={items} className="self-center lg:col-span-2" />
    </Reveal>
  );
}

/* ---------- features ---------- */

/** What the path doesn't show. */
const features = [
  {
    icon: GitMerge,
    title: 'Code',
    items: [
      'Git over HTTP and SSH, LFS with file locking',
      'Protected branches, push rules, signed commits',
      'Repository mirrors, pulled or pushed',
    ],
  },
  {
    icon: ShieldCheck,
    title: 'Security',
    items: [
      'OIDC, passkeys, two-factor with recovery codes',
      'Signed releases, strict CSP, image proxy, rate limits',
      'A fail2ban filter, to ban whoever tries passwords',
    ],
  },
  {
    icon: Plug,
    title: 'Integrations',
    items: [
      'Webhooks for Slack, Discord, Matrix, Teams…',
      'An MCP server for AI assistants, with OAuth',
      'A live inbox, and a switch per kind of email',
    ],
  },
];

function Features() {
  return (
    <div className="border-t border-fd-border bg-fd-card/40">
      <Section id="features" className="py-24">
        <SectionTitle eyebrow="Everything in the box" title="And what holds it all together.">
          What a path doesn&apos;t show, and a team still counts on: no five services and their databases to stitch
          together.
        </SectionTitle>
        <Reveal className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-fd-border bg-fd-border lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="flex flex-col bg-fd-card p-6">
              <div className="mb-4 flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
                  <f.icon className="size-5" />
                </span>
                <h3 className="font-display text-lg font-semibold">{f.title}</h3>
              </div>
              <CheckList items={f.items} />
            </div>
          ))}
        </Reveal>
        <p className="mt-6 text-sm text-fd-muted-foreground">
          Missing a feature? <TextLink href="/roadmap">See the roadmap</TextLink>
        </p>
      </Section>
    </div>
  );
}

/* ---------- next to the others ---------- */

const ms = (n: number) => (n < 1000 ? `${n} ms` : `${(n / 1000).toFixed(1)} s`);
const mib = (n: number) => (n < 1024 ? `${n} MB` : `${(n / 1024).toFixed(1)} GB`);

/** A figure of the comparison, over a bar as long as its share of the largest of its row; `row` staggers the bars as they grow in. */
function Measure({
  value,
  most,
  text,
  ours,
  row,
}: {
  value: number;
  most: number;
  text: string;
  ours: boolean;
  row: number;
}) {
  return (
    <td
      className={cn(
        'px-5 py-4 align-middle transition-colors',
        ours ? 'bg-brand-soft/60 group-hover:bg-brand-soft' : 'group-hover:bg-fd-muted/60',
      )}
    >
      <span className={cn('font-mono tabular-nums', ours ? 'font-semibold text-brand-ink' : 'text-fd-foreground')}>
        {text}
      </span>
      <span aria-hidden className="mt-2 block h-1 overflow-hidden rounded-full bg-fd-muted">
        <span
          className={cn('bar-fill block h-full rounded-full', ours ? 'bg-brand' : 'bg-fd-muted-foreground/45')}
          style={{ width: `${Math.max(2, (value / most) * 100)}%`, '--bar-delay': `${row * 70}ms` } as CSSProperties}
        />
      </span>
    </td>
  );
}

/** A row of a comparison: each forge's figure, and how it reads. */
type CompareRow = {
  id: string;
  label: string;
  /** Under the label, smaller. */
  note?: string;
  values: Record<string, number>;
  text: (n: number) => string;
};

/**
 * The four forges side by side, Forgust first: a table, and on a phone (where five columns show one) a card
 * per row with its four forges one under the other. `versions` heads each forge's column.
 */
function CompareTable({
  rows,
  versions,
  what,
}: {
  rows: CompareRow[];
  versions: Record<string, string>;
  what: string;
}) {
  const { forges } = forgeBench;
  return (
    <>
      <div className="space-y-4 md:hidden">
        {rows.map((row) => {
          const most = Math.max(...forges.map((forge) => row.values[forge.id]));
          return (
            <Reveal key={row.id} className="rounded-xl border border-fd-border bg-fd-card p-4">
              <h3 className="text-sm font-medium">{row.label}</h3>
              {row.note && <p className="text-xs text-fd-muted-foreground">{row.note}</p>}
              <dl className="mt-3 space-y-2 text-sm">
                {forges.map((forge, i) => (
                  <div key={forge.id} className="grid grid-cols-[5.5rem_1fr_4.5rem] items-center gap-3">
                    <dt className={cn(i === 0 ? 'font-semibold text-brand-ink' : 'text-fd-muted-foreground')}>
                      {forge.name}
                    </dt>
                    <dd className="contents">
                      <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-fd-muted">
                        <span
                          className={cn(
                            'bar-fill block h-full rounded-full',
                            i === 0 ? 'bg-brand' : 'bg-fd-muted-foreground/45',
                          )}
                          style={
                            {
                              width: `${Math.max(2, (row.values[forge.id] / most) * 100)}%`,
                              '--bar-delay': `${i * 70}ms`,
                            } as CSSProperties
                          }
                        />
                      </span>
                      <span
                        className={cn('text-right font-mono tabular-nums', i === 0 && 'font-semibold text-brand-ink')}
                      >
                        {row.text(row.values[forge.id])}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          );
        })}
        <p className="font-mono text-xs text-fd-muted-foreground">
          {forges.map((forge) => `${forge.name} ${versions[forge.id]}`).join(' · ')}
        </p>
      </div>
      <Reveal className="overflow-x-auto rounded-xl border border-fd-border bg-fd-card max-md:hidden">
        <table className="w-full min-w-[720px] table-fixed text-left text-sm">
          <thead>
            <tr className="border-b border-fd-border">
              <th className="w-[32%] px-5 py-4">
                <span className="sr-only">{what}</span>
              </th>
              {forges.map((forge, i) => (
                <th key={forge.id} className={cn('w-[17%] px-5 py-4', i === 0 && 'bg-brand-soft')}>
                  <span
                    className={cn('font-display text-base', i === 0 ? 'font-bold text-brand-ink' : 'font-semibold')}
                  >
                    {forge.name}
                  </span>
                  <span className="block font-mono text-xs font-normal text-fd-muted-foreground">
                    {versions[forge.id]}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => {
              const most = Math.max(...forges.map((forge) => row.values[forge.id]));
              return (
                <tr key={row.id} className={cn('group', r < rows.length - 1 && 'border-b border-fd-border')}>
                  <th scope="row" className="px-5 py-4 font-medium transition-colors group-hover:bg-fd-muted/60">
                    {row.label}
                    {row.note && <span className="block text-xs font-normal text-fd-muted-foreground">{row.note}</span>}
                  </th>
                  {forges.map((forge, i) => (
                    <Measure
                      key={forge.id}
                      value={row.values[forge.id]}
                      most={most}
                      text={row.text(row.values[forge.id])}
                      row={r}
                      ours={i === 0}
                    />
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Reveal>
    </>
  );
}

/** Forgust and three forges a team hosts itself, timed the same way: scripts/forge-bench. */
function Compare() {
  const { forges, views, runs, ci } = forgeBench;
  const pages: CompareRow[] = [
    ...views.map((view) => ({ id: view.id, label: view.label, values: view.shown, text: ms })),
    {
      id: 'ram',
      label: 'Memory held after the run',
      note: 'everything it runs, its database included',
      values: Object.fromEntries(forges.map((forge) => [forge.id, forge.ram])),
      text: mib,
    },
  ];
  const pipelines: CompareRow[] = ci.scenarios.map((scenario) => ({
    id: scenario.id,
    label: scenario.label,
    note: scenario.note,
    values: scenario.done,
    text: ms,
  }));

  return (
    <Section id="compare" className="scroll-mt-14 py-24">
      <SectionTitle eyebrow="Next to the others" title="The same pages, timed in four forges.">
        One machine, one repository of 2,000 files with a merge request of 1,000 and 2,000 issues, and a real browser,
        signed in: the time from a click until the page shows what it was opened for.
      </SectionTitle>
      <CompareTable
        rows={pages}
        what="Page"
        versions={Object.fromEntries(forges.map((forge) => [forge.id, forge.version]))}
      />
      <p className="mt-6 text-sm text-fd-muted-foreground text-pretty">
        The median of {runs} loads of each page, on a 12-vCPU development machine.{' '}
        <TextLink href={`${siteRepoUrl}/tree/main/scripts/forge-bench`}>How it was measured</TextLink>
      </p>

      <Reveal className="mt-20 mb-10 max-w-3xl">
        <h3 className="font-display text-2xl font-bold tracking-tight text-balance sm:text-3xl">
          The same pipelines, each forge on its own runner.
        </h3>
        <p className="mt-4 text-fd-muted-foreground text-pretty">
          Each forge&apos;s CI as its documentation sets it up, with Docker and {ci.slots} jobs at once: the time from{' '}
          <code className="font-mono text-sm">git push</code> until the pipeline is done, once its images and caches are
          in place.
        </p>
      </Reveal>
      <CompareTable rows={pipelines} what="Pipeline" versions={ci.runners} />
      <p className="mt-6 text-sm text-fd-muted-foreground text-pretty">
        The median of {ci.runs} pipelines of each kind, on the same machine.{' '}
        <TextLink href={`${siteRepoUrl}/tree/main/scripts/forge-bench/ci`}>How it was measured</TextLink>
      </p>
    </Section>
  );
}

/* ---------- moving in ---------- */

const moves = [
  {
    icon: Import,
    title: 'Import your projects',
    body: 'From GitLab, GitHub, Gitea and Forgejo: repositories, merge requests, issues, labels and members.',
    items: [
      'A dry run first, to see what will happen',
      'What people wrote becomes theirs once they have an account',
      'An import that stopped can be resumed',
    ],
  },
  {
    icon: Workflow,
    title: 'Convert your pipelines',
    body: 'Paste a GitHub Actions workflow or a .gitlab-ci.yml: the Forgust workflow is written as you type.',
    items: ['A list of what is left to do by hand', 'In your browser: the file is sent nowhere'],
    link: ['/docs/ci-cd/converter', 'Convert a workflow'],
  },
];

/** The last question before trying it: what about what we have? */
function Bring() {
  return (
    <Section id="move" className="scroll-mt-14 pb-24">
      <SectionTitle eyebrow="Moving in" title="Bring what you already have." className="mb-10" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {moves.map((m, i) => (
          <Reveal key={m.title} delay={i * 120} className="rounded-xl border border-fd-border bg-fd-card p-6 sm:p-8">
            <span className="mb-5 flex size-10 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
              <m.icon className="size-5" />
            </span>
            <h3 className="font-display text-2xl font-bold tracking-tight text-balance">{m.title}</h3>
            <p className="mt-4 text-fd-muted-foreground text-pretty">{m.body}</p>
            <CheckList items={m.items} className="mt-6" />
            {m.link && (
              <p className="mt-6">
                <TextLink href={m.link[0]}>{m.link[1]}</TextLink>
              </p>
            )}
          </Reveal>
        ))}
      </div>
    </Section>
  );
}

/* ---------- final CTA ---------- */

/** Forgust on this machine, to try it (the README's quick start): a line starting with `#` says what the next one is for. */
const setup = [
  `curl -O ${productRepoUrl.replace('github.com', 'raw.githubusercontent.com')}/main/compose.yml`,
  'docker compose up -d',
  '# then the one-time link that creates the first administrator',
  'docker compose logs forgust | grep setup',
];

function FinalCta() {
  return (
    <Section className="pb-24">
      <Divider>Get started</Divider>
      <Reveal className="relative overflow-hidden rounded-2xl bg-[#1c1915] px-6 py-16 text-center text-white sm:px-16 dark:border dark:border-fd-border dark:bg-fd-card">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -bottom-32 h-80 bg-[radial-gradient(ellipse_at_bottom,rgba(255,101,0,0.35),transparent_65%)]"
        />
        <Boxes className="relative mx-auto mb-6 size-10 text-brand" />
        <h2 className="relative mx-auto max-w-2xl font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          Up and running in two commands.
        </h2>
        {/* as wide as its longest command, which is not cut while the window has the room */}
        <div className="relative mx-auto mt-8 w-fit max-w-full overflow-hidden rounded-xl border border-white/10 bg-black/40 text-left">
          <div className="flex items-center justify-between gap-6 border-b border-white/10 py-1.5 pr-2 pl-5">
            <span className="font-mono text-xs text-white/45">Try it on your machine</span>
            <CopyButton
              text={setup.filter((line) => !line.startsWith('#')).join('\n')}
              className="text-white/70 hover:bg-white/10 hover:text-white"
            />
          </div>
          <pre className="overflow-x-auto px-5 py-4 font-mono text-sm leading-7 text-white/90">
            {setup.map((line) =>
              line.startsWith('#') ? (
                <span key={line} className="mt-2 block whitespace-pre text-white/45">
                  {line}
                </span>
              ) : (
                <span key={line} className="block whitespace-pre">
                  <span className="text-brand select-none">$ </span>
                  {line}
                </span>
              ),
            )}
          </pre>
        </div>
        <p className="relative mt-4 text-sm text-white/60">
          Then open <span className="font-mono text-white/80">http://localhost:8080</span>
        </p>
        <div className={cn('relative mt-8', sameWidth)}>
          <Link
            href={quickStartUrl}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-[#0d0e12] hover:opacity-90"
          >
            Deploy it for your team <ArrowRight className="size-4" />
          </Link>
          <Link
            href="/roadmap"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/20 px-5 text-sm font-semibold hover:bg-white/10"
          >
            See the roadmap
          </Link>
        </div>
      </Reveal>
    </Section>
  );
}
