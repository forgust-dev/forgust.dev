import { ArrowRight, Clock } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthorLine } from '@/components/blog/authors';
import { PostCover } from '@/components/blog/post-cover';
import { TagFilter } from '@/components/blog/tag-filter';
import { type BlogPost, formatDate, getPosts, readingMinutes } from '@/lib/blog';

export const metadata: Metadata = {
  title: 'Blog',
  description: 'How Forgust is built: the design behind its speed, measured, and what we learn along the way.',
};

export default function BlogPage() {
  const posts = getPosts();

  return (
    <main className="mx-auto w-full max-w-(--fd-layout-width) flex-1 px-4 py-16 sm:py-20">
      <header className="max-w-2xl">
        <p className="mb-4 flex items-center gap-3 font-mono text-sm font-medium tracking-wider text-brand-ink uppercase">
          <span aria-hidden className="h-px w-8 bg-brand" />
          Engineering
        </p>
        <h1 className="font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">
          Under the hood of <span className="text-brand">Forgust</span>
        </h1>
        <p className="mt-4 text-lg text-fd-muted-foreground text-pretty">
          How each part is built to stay fast, with the numbers and the code behind it.
        </p>
      </header>

      <TagFilter
        posts={posts.map((post, i) => ({
          url: post.url,
          tags: post.data.tags,
          card: <Card post={post} latest={i === 0} />,
        }))}
      />
    </main>
  );
}

async function Meta({ post }: { post: BlogPost }) {
  const minutes = await readingMinutes(post);

  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fd-muted-foreground">
      <time dateTime={post.data.date.toISOString()}>{formatDate(post.data.date)}</time>
      <span aria-hidden>·</span>
      <span className="inline-flex items-center gap-1">
        <Clock className="size-3.5" aria-hidden /> {minutes} min read
      </span>
    </p>
  );
}

function Tags({ tags }: { tags: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {tags.map((tag) => (
        <li key={tag} className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-medium text-brand-ink">
          {tag}
        </li>
      ))}
    </ul>
  );
}

function Card({ post, latest }: { post: BlogPost; latest: boolean }) {
  return (
    <Link
      href={post.url}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-fd-border bg-fd-card transition-colors hover:border-brand/50"
    >
      <PostCover title={post.data.title} tokens={post.data.cover} className="h-48 border-b border-fd-border sm:h-56" />
      <div className="flex flex-1 flex-col gap-4 p-6">
        <div className="flex flex-wrap items-center gap-2">
          {latest && (
            <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-white">Latest</span>
          )}
          <Tags tags={post.data.tags} />
        </div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-balance group-hover:text-brand-ink">
          {post.data.title}
        </h2>
        {post.data.description && (
          <p className="line-clamp-3 text-fd-muted-foreground text-pretty">{post.data.description}</p>
        )}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-4 pt-2">
          <div className="space-y-2">
            <AuthorLine handles={post.data.authors} />
            <Meta post={post} />
          </div>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand-ink">
            Read <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}
