import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DocsPageView, getPageMetadata } from '@/components/docs-page';
import { apiDir, isApiPage, source } from '@/lib/source';

function getPage(slug: string[] = []) {
  return source.getPage([apiDir, ...slug]) ?? notFound();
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
