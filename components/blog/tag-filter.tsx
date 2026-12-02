'use client';
import { type ReactNode, useEffect, useState } from 'react';
import { cn } from '@/lib/cn';

export type FilteredPost = { url: string; tags: string[]; card: ReactNode };

/** `?tag=` of the address, the tag the list opens on. */
const param = 'tag';

/**
 * The posts, with a button per tag to show only theirs. The site is static: the cards are all in the
 * page and the filter hides the others. The tag goes in the address, so a filtered list can be shared.
 */
export function TagFilter({ posts }: { posts: FilteredPost[] }) {
  const counts = new Map<string, number>();
  for (const tag of posts.flatMap((post) => post.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  const tags = [...counts.keys()].sort((a, b) => a.localeCompare(b));
  const [active, setActive] = useState<string | null>(null);
  // the same from one render to the next, for the effect below
  const known = tags.join('\n');

  // read after the page is up: the static HTML is the whole list. An unknown tag is ignored
  useEffect(() => {
    const tag = new URLSearchParams(window.location.search).get(param);
    if (tag && known.split('\n').includes(tag)) setActive(tag);
  }, [known]);

  function choose(tag: string | null) {
    setActive(tag);
    const url = new URL(window.location.href);
    if (tag) url.searchParams.set(param, tag);
    else url.searchParams.delete(param);
    window.history.replaceState(null, '', url);
  }

  const shown = active ? posts.filter((post) => post.tags.includes(active)) : posts;
  const button = (selected: boolean) =>
    cn(
      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition-colors',
      selected
        ? 'border-brand bg-brand text-white'
        : 'border-fd-border bg-fd-card text-fd-muted-foreground hover:border-brand/50 hover:text-fd-foreground',
    );

  return (
    <>
      {tags.length > 0 && (
        <fieldset className="mt-12 flex min-w-0 flex-wrap gap-2">
          <legend className="sr-only">Filter by tag</legend>
          <button type="button" aria-pressed={active === null} onClick={() => choose(null)} className={button(!active)}>
            All <span className="text-xs opacity-70">{posts.length}</span>
          </button>
          {tags.map((tag) => (
            <button
              key={tag}
              type="button"
              aria-pressed={active === tag}
              onClick={() => choose(active === tag ? null : tag)}
              className={button(active === tag)}
            >
              {tag} <span className="text-xs opacity-70">{counts.get(tag)}</span>
            </button>
          ))}
        </fieldset>
      )}
      <ul className="mt-6 grid gap-6 md:grid-cols-2">
        {shown.map((post) => (
          <li key={post.url}>{post.card}</li>
        ))}
      </ul>
    </>
  );
}
