import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ArrowRight,
  Boxes,
  Check,
  ChevronDown,
  CircleCheckBig,
  Compass,
  GitBranch,
  GitMerge,
  GitPullRequestArrow,
  Import,
  KanbanSquare,
  type LucideIcon,
  MousePointerClick,
  Plug,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Workflow,
} from 'lucide-react';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { AppFrame } from '@/components/app-frame';
import { BrowserFrame } from '@/components/browser-frame';
import { CopyButton } from '@/components/copy-button';
import { Screenshot } from '@/components/logo';
import { Reveal } from '@/components/reveal';
import { ScreenshotTabs, type ScreenshotView } from '@/components/screenshot-tabs';
import { cn } from '@/lib/cn';
import { forgeBench } from '@/lib/forge-bench';
import { getStars } from '@/lib/github';
import { currentVersion, gitConfig, productRepoUrl, quickStartUrl } from '@/lib/shared';

const siteRepoUrl = `https://github.com/${gitConfig.user}/${gitConfig.repo}`;

/** The pages scripts/gen-app-demo.sh recorded: the live demos open on three of them. */
const demoPages: string[] = JSON.parse(
  readFileSync(join(process.cwd(), 'public/app-demo/recording.json'), 'utf8'),
).pages;
/** The pipeline the live pipeline opens on: the first page recorded, whose number each seed decides. */
const demoPipeline = demoPages[0];
/** The Smart View the live Smart View opens on: its main parts. */
const demoSmartView = demoPages.find((page) => page.endsWith('/-/smart_view')) ?? demoPipeline;

/** The commit tree the live one opens on. */
const demoTree = demoPages.find((page) => page.endsWith('/-/commits/main?view=tree')) ?? demoPipeline;

export default async function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      <Hero stars={await getStars()} />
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

      <Section className="rise relative pb-28 [--rise-delay:360ms]">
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

/* ---------- the path ---------- */

/** What a team does with a change, in order: a line runs down its side, as in the commit tree, with a commit per step. */
function Path() {
  return (
    <div id="path" className="scroll-mt-14">
      <Section className="pt-12">
        <SectionTitle eyebrow="How it works" title="One change, from the first look to production." className="mb-14">
          Seven steps your team takes every day, in one app. The pictures are of Forgust&apos;s demo, the shop of a
          company named Acme, and three of the steps are the real thing, to click through.
        </SectionTitle>
      </Section>
      <Section className="pb-24">
        <Step id="understand" name="Understand" icon={Compass}>
          <WideStep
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

        <Step id="plan" name="Plan" icon={KanbanSquare}>
          <RowStep
            title="Know what to work on next."
            body="An issue says what is wanted, by when and who is on it, and links to the merge request that closes it. Home gathers what waits for you across your projects, so the day starts with a list."
            items={[
              'Milestones that say what is late, what comes next and what is left',
              'Labels, due dates and templates',
              'To-dos when you are assigned, mentioned or asked for a review',
              'Confidential issues and internal notes',
            ]}
            link={['/docs/guides/issues', 'About issues']}
            views={[
              { label: 'Issue', screenshot: 'issue', url: 'git.example.com/acme/shop/-/issues/1' },
              { label: 'All', screenshot: 'issues', url: 'git.example.com/acme/shop/-/issues' },
              { label: 'Milestones', screenshot: 'milestones', url: 'git.example.com/acme/shop/-/milestones' },
              { label: 'Home', screenshot: 'home', url: 'git.example.com' },
            ]}
          />
        </Step>

        <Step id="review" name="Review" icon={GitPullRequestArrow}>
          <RowStep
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
              { label: 'Overview', screenshot: 'merge-request', url: 'git.example.com/acme/shop/-/merge_requests/2' },
              { label: 'Diff', screenshot: 'diff', url: 'git.example.com/acme/shop/-/merge_requests/2/diffs' },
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

        <Step id="check" name="Check" icon={CircleCheckBig}>
          <WideStep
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
              link={['/docs/security/scanners', 'About security scanning']}
              views={[{ label: 'Security', screenshot: 'security', url: 'git.example.com/acme/shop/-/security' }]}
            />
          </div>
        </Step>

        <Step id="merge" name="Merge" icon={GitMerge}>
          <WideStep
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
            <AppFrame
              page={demoTree}
              drawn=".flow-next"
              tallest={780}
              title="The commit tree of a branch in Forgust, with its open merge requests, its commits and what production has"
              url={`git.example.com${demoTree}`}
            />
            <LiveHint>
              <strong className="font-semibold text-fd-foreground">Try it:</strong> review a merge request in its place,
              unfold a merge, choose a block.
            </LiveHint>
          </WideStep>
        </Step>

        <Step id="ship" name="Ship" icon={Rocket}>
          <RowStep
            title="Is it in production yet?"
            body="Once merged, a merge request says how far its change got: its release, staging, production, each with its date. So does the issue it closed."
            items={[
              'Environments, with who deployed what, and since when',
              'Tags as versions: what each one brought, and where it runs',
              'Releases, with their notes, their files and what isn’t released yet, immutable if you want',
              'A registry for container images, and one for Python packages',
              'Forgust Pages, for a site built by a pipeline',
            ]}
            link={['/docs/ci-cd/environments', 'About environments']}
            views={[
              { label: 'Merged', screenshot: 'merged', url: 'git.example.com/acme/shop/-/merge_requests/17' },
              { label: 'Tags', screenshot: 'tags', url: 'git.example.com/acme/checkout/-/tags' },
              { label: 'Releases', screenshot: 'releases', url: 'git.example.com/acme/shop/-/releases' },
              { label: 'Python', screenshot: 'package', url: 'git.example.com/acme/shop/-/python_packages' },
            ]}
            flip
          />
        </Step>

        <Step id="improve" name="Improve" icon={TrendingUp}>
          <RowStep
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

/**
 * A step of the path: its commit and its name, and the line that leads to the next one. On a phone the
 * line has no room beside the text, and only the commit stays.
 */
function Step({ id, name, icon: Icon, children }: { id: string; name: string; icon: LucideIcon; children: ReactNode }) {
  return (
    <section id={id} className="group/step relative scroll-mt-24 pb-28 last:pb-0 lg:pb-40 lg:pl-16">
      <span
        aria-hidden
        className="absolute top-5 bottom-0 left-[19px] w-0.5 bg-fd-border group-last/step:[mask-image:linear-gradient(to_bottom,black_40%,transparent)] max-lg:hidden"
      >
        <span className="path-line absolute inset-0 bg-brand" />
      </span>
      {/* the commit of the next step starts where this line ends */}
      <h3 className="mb-8 flex items-center gap-3 lg:-ml-16 lg:gap-6">
        <span
          aria-hidden
          className="relative flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-fd-border bg-fd-background text-fd-muted-foreground"
        >
          <Icon className="size-5" />
          <span className="path-commit absolute -inset-0.5 flex items-center justify-center rounded-full bg-brand text-[#0d0e12]">
            <Icon className="size-5" />
          </span>
        </span>
        <span className="font-mono text-sm font-medium tracking-wider text-brand-ink uppercase">{name}</span>
      </h3>
      {children}
    </section>
  );
}

type StepText = {
  title: string;
  body: ReactNode;
  items: string[];
  /** The page of the docs that says more, and its text. */
  link?: [href: string, text: string];
};

const stepTitle = 'font-display text-2xl font-bold tracking-tight text-balance sm:text-3xl';

/** Its text over what it shows, which has the whole width. */
function WideStep({ title, body, items, link, children }: StepText & { children: ReactNode }) {
  return (
    <Reveal>
      <div className="grid grid-cols-1 gap-x-14 gap-y-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <h4 className={stepTitle}>{title}</h4>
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
        <h4 className={stepTitle}>{title}</h4>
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
        <h5 className="flex items-center gap-3 font-display text-xl font-bold tracking-tight">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
            <Icon className="size-5" />
          </span>
          {title}
        </h5>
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
    icon: GitBranch,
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

const ms = (n: number) => (n < 1000 ? `${Math.round(n)} ms` : `${(n / 1000).toFixed(1)} s`);
const mib = (n: number) => (n < 1024 ? `${n} MB` : `${(n / 1024).toFixed(1)} GB`);

type Figures = Readonly<Record<string, number>>;

/** For each forge, the average of its figures. */
const average = (rows: readonly Figures[]): Figures =>
  Object.fromEntries(
    forgeBench.forges.map(({ id }) => [id, rows.reduce((sum, row) => sum + row[id], 0) / rows.length]),
  );

const memory: Figures = Object.fromEntries(forgeBench.forges.map((forge) => [forge.id, forge.ram]));

/** One question, and a bar for each forge: Forgust's in its color, the others in gray. */
function BarCard({
  title,
  note,
  figures,
  text,
  delay,
}: {
  title: string;
  /** What was measured, in a line. */
  note: string;
  figures: Figures;
  text: (n: number) => string;
  delay: number;
}) {
  const most = Math.max(...Object.values(figures));
  return (
    <Reveal delay={delay} className="flex flex-col rounded-xl border border-fd-border bg-fd-card p-6">
      <h3 className="font-display text-xl font-bold tracking-tight">{title}</h3>
      <p className="mt-1 text-sm text-fd-muted-foreground text-pretty">{note}</p>
      <ul className="mt-auto space-y-4 pt-8">
        {forgeBench.forges.map((forge, i) => (
          <li key={forge.id}>
            <div className={cn('flex items-baseline justify-between text-sm', i === 0 && 'font-semibold')}>
              <span className={cn(i > 0 && 'text-fd-muted-foreground')}>{forge.name}</span>
              <span className="tabular-nums">{text(figures[forge.id])}</span>
            </div>
            <div aria-hidden className="mt-1.5 h-2.5">
              <span
                className={cn('bar-fill block h-full rounded-r', i === 0 ? 'bg-brand' : 'bg-fd-muted-foreground/45')}
                style={
                  {
                    width: `${Math.max(1, (figures[forge.id] / most) * 100)}%`,
                    '--bar-delay': `${i * 70}ms`,
                  } as CSSProperties
                }
              />
            </div>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

type Measured = { id: string; label: string; note?: string; figures: Figures };

/** Every figure behind the bars, in one table. */
function Measurements({
  groups,
}: {
  groups: { title: string; text: (n: number) => string; rows: readonly Measured[] }[];
}) {
  const { forges } = forgeBench;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr>
            <th className="px-5 py-3">
              <span className="sr-only">What was measured</span>
            </th>
            {forges.map((forge, i) => (
              <th key={forge.id} className={cn('px-5 py-3 text-right', i === 0 && 'bg-brand-soft')}>
                {forge.name}
                <span className="block text-xs font-normal text-fd-muted-foreground">{forge.version}</span>
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.title}>
            <tr className="border-y border-fd-border bg-fd-muted/50">
              <th colSpan={forges.length + 1} scope="rowgroup" className="px-5 py-2 font-semibold">
                {group.title}
              </th>
            </tr>
            {group.rows.map((row) => (
              <tr key={row.id} className="border-b border-fd-border/60 last:border-0">
                <th scope="row" className="px-5 py-2.5 font-normal">
                  {row.label}
                  {row.note && <span className="text-fd-muted-foreground">, {row.note}</span>}
                </th>
                {forges.map((forge, i) => (
                  <td
                    key={forge.id}
                    className={cn(
                      'px-5 py-2.5 text-right whitespace-nowrap tabular-nums',
                      i === 0 ? 'bg-brand-soft/60 font-semibold' : 'text-fd-muted-foreground',
                    )}
                  >
                    {group.text(row.figures[forge.id])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

/** Forgust and three forges a team hosts itself, timed the same way: scripts/forge-bench. */
function Compare() {
  const { views, runs, ci } = forgeBench;
  const pages = views.map(({ id, label, shown }) => ({ id, label, figures: shown }));
  const pipelines = ci.scenarios.map(({ id, label, note, done }) => ({ id, label, note, figures: done }));

  return (
    <Section id="compare" className="scroll-mt-14 py-24">
      <SectionTitle eyebrow="Next to the others" title="The same work, timed in four forges." className="mb-12">
        One machine, one large repository, and each forge set up as its documentation says.
      </SectionTitle>
      <div className="grid gap-6 lg:grid-cols-3">
        <BarCard
          title="Opening a page"
          note={`From the click until it shows, on average over ${pages.length} pages.`}
          figures={average(pages.map((row) => row.figures))}
          text={ms}
          delay={0}
        />
        <BarCard
          title="Running a pipeline"
          note={`From the push until it is done, on average over ${pipelines.length} pipelines.`}
          figures={average(pipelines.map((row) => row.figures))}
          text={ms}
          delay={120}
        />
        <BarCard
          title="Memory"
          note="Held after the run by everything it needs, its database included."
          figures={memory}
          text={mib}
          delay={240}
        />
      </div>
      <details className="group/all mt-6 overflow-hidden rounded-xl border border-fd-border bg-fd-card">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-semibold hover:bg-fd-muted/50 [&::-webkit-details-marker]:hidden">
          All {pages.length + pipelines.length + 1} measurements
          <ChevronDown aria-hidden className="size-4 transition-transform group-open/all:rotate-180" />
        </summary>
        <div className="border-t border-fd-border">
          <Measurements
            groups={[
              { title: 'Opening a page', text: ms, rows: pages },
              { title: 'Running a pipeline', text: ms, rows: pipelines },
              {
                title: 'Memory',
                text: mib,
                rows: [{ id: 'ram', label: 'After the run', note: 'database included', figures: memory }],
              },
            ]}
          />
          <p className="border-t border-fd-border px-5 py-4 text-sm text-fd-muted-foreground text-pretty">
            Medians of {runs} loads of each page and {ci.runs} runs of each pipeline, {ci.slots} jobs at once, on a
            12-vCPU machine. The repository has 2,000 files, 2,000 issues and a merge request of 1,000 files. Runners:{' '}
            {Object.values(ci.runners).join(', ')}.
          </p>
        </div>
      </details>
      <p className="mt-6 text-sm text-fd-muted-foreground">
        Measured with Forgust {forgeBench.forges[0].version}.{' '}
        <TextLink href={`${siteRepoUrl}/tree/main/scripts/forge-bench`}>How it was measured</TextLink>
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
    link: ['/docs/integrations/importing', 'How an import goes'],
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
