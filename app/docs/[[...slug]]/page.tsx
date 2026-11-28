import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DocsPageView, getPageMetadata } from '@/components/docs-page';
import { apiRoute, docsEnabled } from '@/lib/shared';
import { isApiPage, source } from '@/lib/source';

function getPage(slug?: string[]) {
  const page = source.getPage(slug);
  // the API reference is served under its own route, see app/api-reference
  if (!page || isApiPage(page)) notFound();

  return page;
}

export default async function Page(props: PageProps<'/docs/[[...slug]]'>) {
  const params = await props.params;
  // the guides are not published yet: the docs start at the API reference. A static site has no
  // redirect: this page sends the browser on, with or without scripts
  if (!docsEnabled && !params.slug?.length) {
    return (
      <p className="p-8 text-sm text-fd-muted-foreground">
        <meta httpEquiv="refresh" content={`0;url=${apiRoute}`} />
        The documentation is on its way. <Link href={apiRoute}>Go to the API reference</Link>.
      </p>
    );
  }

  return <DocsPageView page={getPage(params.slug)} />;
}

export async function generateStaticParams() {
  const params = source.generateParams().filter((item) => !isApiPage({ slugs: item.slug }));

  // `/docs` itself, which then goes to the API reference (see above)
  return docsEnabled ? params : [...params, { slug: [] }];
}

export async function generateMetadata(props: PageProps<'/docs/[[...slug]]'>): Promise<Metadata> {
  const params = await props.params;
  if (!docsEnabled && !params.slug?.length) return { title: 'Documentation', robots: { index: false } };

  return getPageMetadata(getPage(params.slug));
}
