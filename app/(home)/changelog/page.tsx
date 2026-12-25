import { ArrowUpRight } from 'lucide-react';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { getReleases, type Release } from '@/lib/github';
import { productRepoUrl } from '@/lib/shared';

export const metadata: Metadata = {
  title: 'Changelog',
  description: 'What each release of Forgust brought: its features and its fixes.',
};

const releasesUrl = `${productRepoUrl}/releases`;

export default async function ChangelogPage() {
  const releases = await getReleases();

  return (
    <main className="mx-auto w-full max-w-(--fd-layout-width) flex-1 px-4 py-16 sm:py-20">
      <header className="max-w-2xl">
        <p className="mb-3 font-mono text-xs font-medium tracking-wider text-brand-ink uppercase">Changelog</p>
        <h1 className="font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">
          What each release brought
        </h1>
        <p className="mt-4 text-lg text-fd-muted-foreground text-pretty">
          The features and the fixes of every release, from its notes on{' '}
          <a href={releasesUrl} className="text-fd-foreground underline underline-offset-4">
            GitHub
          </a>
          , where each also lists its images and its dependency updates.
        </p>
      </header>

      {releases?.length ? (
        <div className="mt-14 border-t border-fd-border">
          {releases.map((release) => (
            <ReleaseNotes key={release.version} release={release} />
          ))}
        </div>
      ) : (
        // GitHub did not answer when the site was built
        <p className="mt-14 border-t border-fd-border pt-8 text-fd-muted-foreground">
          The releases are on{' '}
          <a href={releasesUrl} className="text-fd-foreground underline underline-offset-4">
            GitHub
          </a>
          .
        </p>
      )}
    </main>
  );
}

const day = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });

function ReleaseNotes({ release }: { release: Release }) {
  return (
    <section
      id={`v${release.version}`}
      aria-labelledby={`v${release.version}-title`}
      className="grid scroll-mt-20 gap-x-10 gap-y-6 border-b border-fd-border py-12 lg:grid-cols-4"
    >
      <div className="lg:sticky lg:top-20 lg:self-start">
        <h2 id={`v${release.version}-title`} className="font-display text-3xl font-bold tracking-tight">
          {release.version}
        </h2>
        {release.date && (
          <time dateTime={release.date} className="mt-1 block text-sm text-fd-muted-foreground">
            {day.format(new Date(release.date))}
          </time>
        )}
        <a
          href={release.url}
          className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-ink hover:underline"
        >
          Release on GitHub <ArrowUpRight className="size-4" aria-hidden />
        </a>
      </div>
      <div className="min-w-0 space-y-8 lg:col-span-3">
        {/* biome-ignore-start lint/suspicious/noArrayIndexKey: notes in their order; two lines can read the same */}
        {release.intro.map((paragraph, index) => (
          <p key={index} className="max-w-3xl text-fd-muted-foreground text-pretty">
            {inline(paragraph)}
          </p>
        ))}
        {release.sections.map((section, index) => (
          <div key={index}>
            {section.title && (
              <h3 className="mb-3 font-mono text-xs font-medium tracking-wider text-fd-muted-foreground uppercase">
                {section.title}
              </h3>
            )}
            <ul className="max-w-3xl space-y-2 text-sm">
              {section.items.map((item, index) => (
                <li key={index} className="flex gap-3">
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
                  <span className="min-w-0 wrap-anywhere">{inline(item)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {/* biome-ignore-end lint/suspicious/noArrayIndexKey: as above */}
      </div>
    </section>
  );
}

const marks = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\(#\d+\)|\([0-9a-f]{7,40}\)|by @[\w-]+$)/;

/**
 * The little Markdown of a line of notes: `code`, **bold**, `[text](https://…)`, `(#89)`, a link to the pull request,
 * `(e171895)`, a link to the commit of a line with no pull request, and `by @someone`, a link to who
 * wrote it when it is not the maintainers.
 */
function inline(text: string): ReactNode[] {
  return text.split(marks).map((part, index) => {
    // biome-ignore-start lint/suspicious/noArrayIndexKey: the parts of one line, in order
    if (/^`[^`]+`$/.test(part)) {
      return (
        <code key={index} className="rounded bg-fd-muted px-1 py-0.5 font-mono text-[0.9em]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (/^\*\*[^*]+\*\*$/.test(part)) {
      return (
        <strong key={index} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part);
    if (link) {
      return (
        <a key={index} href={link[2]} className="text-fd-foreground underline underline-offset-4 hover:text-brand-ink">
          {inline(link[1])}
        </a>
      );
    }
    const pull = /^\(#(\d+)\)$/.exec(part)?.[1];
    if (pull) {
      return (
        <a
          key={index}
          href={`${productRepoUrl}/pull/${pull}`}
          className="font-mono text-xs text-fd-muted-foreground hover:text-brand-ink hover:underline"
        >
          #{pull}
        </a>
      );
    }

    const commit = /^\(([0-9a-f]{7,40})\)$/.exec(part)?.[1];
    if (commit) {
      return (
        <a
          key={index}
          href={`${productRepoUrl}/commit/${commit}`}
          className="font-mono text-xs text-fd-muted-foreground hover:text-brand-ink hover:underline"
        >
          {commit.slice(0, 7)}
        </a>
      );
    }
    const author = /^by @([\w-]+)$/.exec(part)?.[1];
    if (author) {
      return (
        <span key={index} className="font-mono text-xs text-fd-muted-foreground">
          by{' '}
          <a href={`https://github.com/${author}`} className="hover:text-brand-ink hover:underline">
            @{author}
          </a>
        </span>
      );
    }

    return part;
    // biome-ignore-end lint/suspicious/noArrayIndexKey: as above
  });
}
