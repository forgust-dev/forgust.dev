import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DocsPageView, getPageMetadata } from '@/components/docs-page';
import { isApiPage, source } from '@/lib/source';

function getPage(slug?: string[]) {
  const page = source.getPage(slug);
  // the API reference is served under its own route (app/api-reference), and a locked page has none
  if (!page || isApiPage(page)) notFound();

  return page;
}

export default async function Page(props: PageProps<'/docs/[[...slug]]'>) {
  const params = await props.params;

  return <DocsPageView page={getPage(params.slug)} />;
}

export async function generateStaticParams() {
  return source.generateParams().filter((item) => !isApiPage({ slugs: item.slug }));
}

export async function generateMetadata(props: PageProps<'/docs/[[...slug]]'>): Promise<Metadata> {
  const params = await props.params;

  return getPageMetadata(getPage(params.slug));
}
