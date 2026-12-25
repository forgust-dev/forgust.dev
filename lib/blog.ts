import { loader } from 'fumadocs-core/source';
import { pageSchema } from 'fumadocs-core/source/schema';
import { defineCollections } from 'fumadocs-mdx/macro';
import { z } from 'zod';
import { blogRoute } from './shared';

/** Words a cover may light: the smallest cover has 60 cells, and a few stand out better than many. */
export const maxCoverWords = 24;

const posts = defineCollections({
  type: 'doc',
  dir: 'content/blog',
  // the text of a post with its headings and code, for its reading time
  postprocess: { includeProcessedMarkdown: true },
  schema: pageSchema.extend({
    /** The title search engines show, whole, where the post's own says too little out of its context. */
    metaTitle: z.string().optional(),
    /** The description search engines show, in place of the post's own. */
    metaDescription: z.string().optional(),
    /** The day it was published: `2026-11-30`, which YAML reads as a date already. */
    date: z.coerce.date(),
    /** GitHub handles: their avatars and profiles are shown. Each once, in their order. */
    authors: z
      .array(z.string())
      .min(1)
      .transform((handles) => [...new Set(handles)]),
    /** Topics, shown as pills. */
    tags: z.array(z.string()).default([]),
    /** Words lit in the brand colour on the cover (components/blog/post-cover.tsx). */
    cover: z.array(z.string()).max(maxCoverWords).default([]),
    /** A header of its own, by name (components/blog/post-header.tsx), in place of the cover. */
    header: z.string().optional(),
  }),
});

/** The articles of the blog: a source of its own, apart from the docs (no sidebar, no docs search). */
export const blog = loader(posts.toFumadocsSource(), { baseUrl: blogRoute });

export type BlogPost = ReturnType<typeof blog.getPages>[number];

/**
 * The posts, newest first. An `index.mdx` would be the blog page itself, which lists the posts: it is
 * left out. A post in a folder is served at its path, `2026/foo.mdx` at `/blog/2026/foo`.
 */
export function getPosts(): BlogPost[] {
  return blog
    .getPages()
    .filter((post) => post.slugs.length > 0)
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

/** The post at these slugs, if it is one of `getPosts`. */
export function getPost(slugs: string[]): BlogPost | undefined {
  return slugs.length > 0 ? blog.getPage(slugs) : undefined;
}

const day = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });

export function formatDate(date: Date): string {
  return day.format(date);
}

/** Minutes to read, from the whole text of the post, headings and code included (at 230 words a minute). */
export async function readingMinutes(post: BlogPost): Promise<number> {
  const words = (await post.data.getText('processed')).split(/\s+/).filter(Boolean).length;

  return Math.max(1, Math.round(words / 230));
}
