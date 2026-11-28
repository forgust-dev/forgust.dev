import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { DocsPageView, getPageMetadata } from '@/components/docs-page';
import { apiRoute, docsEnabled } from '@/lib/shared';
import { isApiPage, source } from '@/lib/source';

function getPage(slug?: string[]) {
  // the guides are not published yet: the docs start at the API reference
  if (!docsEnabled && !slug?.length) redirect(apiRoute);
  const page = source.getPage(slug);
  // the API reference is served under its own route, see app/api-reference
  if (!page || isApiPage(page)) notFound();

  return page;
}

export default async function Page(props: PageProps<'/docs/[[...slug]]'>) {
  const params = await props.params;

  return <DocsPageView page={getPage(params.slug)} />;
}

export async function generateStaticParams() {
  const params = source.generateParams().filter((item) => !isApiPage({ slugs: item.slug }));

  // `/docs` itself, which then goes to the API reference (see above)
  return docsEnabled ? params : [...params, { slug: [] }];
}

export async function generateMetadata(props: PageProps<'/docs/[[...slug]]'>): Promise<Metadata> {
  const params = await props.params;

  return getPageMetadata(getPage(params.slug));
}
