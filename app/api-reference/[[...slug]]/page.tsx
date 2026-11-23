import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { DocsPageView, getPageMetadata } from '@/components/docs-page';
import { apiDir, isApiPage, source } from '@/lib/source';

function getPage(slug: string[] = []) {
  const page = source.getPage([apiDir, ...slug]);
  if (page) return page;

  // an operation's page is named after its route, unique: under another group, it moved there
  const name = slug.at(-1);
  const moved = source
    .getPages()
    .find((item) => item.type === 'openapi' && isApiPage(item) && item.slugs.at(-1) === name);
  if (moved) permanentRedirect(moved.url);
  notFound();
}

export default async function Page(props: PageProps<'/api-reference/[[...slug]]'>) {
  const params = await props.params;

  return <DocsPageView page={getPage(params.slug)} />;
}

export async function generateStaticParams() {
  return source
    .generateParams()
    .filter((params) => isApiPage({ slugs: params.slug }))
    .map((params) => ({ ...params, slug: params.slug.slice(1) }));
}

export async function generateMetadata(props: PageProps<'/api-reference/[[...slug]]'>): Promise<Metadata> {
  const params = await props.params;

  return getPageMetadata(getPage(params.slug));
}
