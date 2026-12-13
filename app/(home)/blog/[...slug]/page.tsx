import { ArrowLeft, Clock } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Fragment } from 'react';
import { AuthorList } from '@/components/blog/authors';
import { ChunkRewrite } from '@/components/blog/chunk-rewrite';
import { IncrementalIndex, LatencyBars, PostingLists, SearchPipeline } from '@/components/blog/diagrams';
import { FrameWindow } from '@/components/blog/frame-window';
import { BlockStory, ForgustStrip, SameBlock } from '@/components/blog/history';
import { HistoryReplay } from '@/components/blog/history-replay';
import { IdentityMerge } from '@/components/blog/identity-merge';
import { CiOnMap, ImpactTree, MapDiff, MrFacts } from '@/components/blog/in-forgust';
import {
  CompressionBars,
  DefinitionGrid,
  LogLifecycle,
  RowSplit,
  SeekTable,
  Shrinkage,
} from '@/components/blog/job-logs';
import { MapLayout } from '@/components/blog/map-layout';
import { BusFactor, LeaveMeOut, PeoplePanel, ToShare } from '@/components/blog/people';
import { PostCover } from '@/components/blog/post-cover';
import { PostToc } from '@/components/blog/post-toc';
import { PushTimeline } from '@/components/blog/push-timeline';
import { ReviewerFunnel } from '@/components/blog/reviewer-funnel';
import { RootWalk } from '@/components/blog/root-walk';
import { ComposeGuess, LiveMap, ManifestLinks, RepoFiles } from '@/components/blog/smart-view';
import { TrigramWindow } from '@/components/blog/trigram-window';
import { getMDXComponents } from '@/components/mdx';
import { type BlogPost, getPost as findPost, formatDate, getPosts, readingMinutes } from '@/lib/blog';
import { appName, blogRoute } from '@/lib/shared';

/** What a post may draw with, on top of the components of the docs. */
const blogComponents = {
  BlockStory,
  BusFactor,
  ChunkRewrite,
  CiOnMap,
  ComposeGuess,
  CompressionBars,
  DefinitionGrid,
  ForgustStrip,
  FrameWindow,
  HistoryReplay,
  IdentityMerge,
  ImpactTree,
  IncrementalIndex,
  LatencyBars,
  LeaveMeOut,
  LiveMap,
  LogLifecycle,
  ManifestLinks,
  MapDiff,
  MapLayout,
  MrFacts,
  PeoplePanel,
  PostingLists,
  PushTimeline,
  RepoFiles,
  ReviewerFunnel,
  RootWalk,
  RowSplit,
  SameBlock,
  SearchPipeline,
  SeekTable,
  Shrinkage,
  ToShare,
  TrigramWindow,
};

function getPost(slug: string[]): BlogPost {
  const post = findPost(slug);
  if (!post) notFound();

  return post;
}

export default async function BlogPostPage(props: PageProps<'/blog/[...slug]'>) {
  const { slug } = await props.params;
  const post = getPost(slug);
  const MDX = post.data.body;
  const minutes = await readingMinutes(post);

  // as wide as the text, the gap and the side column: the column stays next to the text
  return (
    <main className="mx-auto w-full max-w-[66rem] flex-1 px-4 py-12 sm:py-16">
      <Link
        href={blogRoute}
        className="inline-flex items-center gap-1 text-sm text-fd-muted-foreground hover:text-fd-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> All articles
      </Link>

      <header className="mt-8 max-w-3xl">
        {post.data.tags.length > 0 && (
          <p className="mb-4 flex items-center gap-3 font-mono text-sm font-medium tracking-wider text-brand-ink uppercase">
            <span aria-hidden className="h-px w-8 bg-brand" />
            {post.data.tags.map((tag, i) => (
              <Fragment key={tag}>
                {i > 0 && <span aria-hidden>·</span>}
                <Link href={`${blogRoute}?tag=${encodeURIComponent(tag)}`} className="hover:underline">
                  {tag}
                </Link>
              </Fragment>
            ))}
          </p>
        )}
        <h1 className="font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">{post.data.title}</h1>
        {post.data.description && (
          <p className="mt-4 text-lg text-fd-muted-foreground text-pretty">{post.data.description}</p>
        )}
      </header>

      <PostCover
        title={post.data.title}
        tokens={post.data.cover}
        cells={80}
        className="mt-10 h-40 rounded-2xl border border-fd-border sm:h-56"
      />

      <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <article className="prose max-w-none min-w-0">
          <MDX components={getMDXComponents(blogComponents)} />
        </article>

        <aside className="order-first lg:order-none">
          <div className="space-y-8 lg:sticky lg:top-24">
            <div className="rounded-xl border border-fd-border bg-fd-card p-4">
              <p className="mb-3 font-mono text-xs font-medium tracking-wider text-fd-muted-foreground uppercase">
                Written by
              </p>
              <AuthorList handles={post.data.authors} />
              <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-fd-border pt-3 text-xs text-fd-muted-foreground">
                <time dateTime={post.data.date.toISOString()}>{formatDate(post.data.date)}</time>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-3.5" aria-hidden /> {minutes} min read
                </span>
              </p>
            </div>
            <div className="hidden lg:block">
              <PostToc toc={post.data.toc} />
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

export function generateStaticParams() {
  return getPosts().map((post) => ({ slug: post.slugs }));
}

export async function generateMetadata(props: PageProps<'/blog/[...slug]'>): Promise<Metadata> {
  const { slug } = await props.params;
  const post = getPost(slug);

  return {
    title: post.data.title,
    description: post.data.description,
    authors: post.data.authors.map((handle) => ({ name: handle, url: `https://github.com/${handle}` })),
    // Next.js puts this in place of the `openGraph` of app/layout.tsx, not over it: its site name and
    // image are repeated here, or a shared link shows neither
    openGraph: {
      siteName: appName,
      images: '/social-preview.png',
      type: 'article',
      publishedTime: post.data.date.toISOString(),
    },
  };
}
