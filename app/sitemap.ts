import type { MetadataRoute } from 'next';
import { getPosts } from '@/lib/blog';
import { blogRoute, siteUrl } from '@/lib/shared';
import { source } from '@/lib/source';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [...source.getPages(), ...getPosts()].map((page) => page.url);

  return ['/', '/roadmap', '/changelog', blogRoute, ...pages].map((path) => ({
    url: new URL(path, siteUrl).toString(),
  }));
}
