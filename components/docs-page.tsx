import type { InferPageType } from 'fumadocs-core/source';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/docs/page';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import type { Metadata } from 'next';
import { ApiOperationList } from '@/components/api-operation-list';
import { OpenAPIPage } from '@/components/api-page';
import { getMDXComponents } from '@/components/mdx';
import { getPageImageUrl, gitConfig } from '@/lib/shared';
import { getApiGroupOperations, getDocsNeighbours, isApiPage, source } from '@/lib/source';

type Page = InferPageType<typeof source>;

/** A page of the source, for the routes of the docs and of the API reference. */
export async function DocsPageView({ page }: { page: Page }) {
  if (page.type === 'openapi') {
    return (
      <DocsPage toc={page.data.toc} full>
        <DocsTitle>{page.data.title}</DocsTitle>
        <DocsDescription>{page.data.description}</DocsDescription>
        <DocsBody>
          <ApiOperationList operations={getApiGroupOperations(page)} />
          <OpenAPIPage {...page.data.getOpenAPIPageProps()} />
        </DocsBody>
      </DocsPage>
    );
  }

  // its content, compiled on demand: listing the pages loads none of it
  const { body: MDX, toc } = await page.data.load();
  // the Markdown copy is a file next to the page once built (`postbuild`); `next dev` serves it from its route
  const markdownUrl = `${process.env.NODE_ENV === 'development' ? '/llms.mdx' : ''}${page.url}.md`;

  return (
    <DocsPage
      toc={toc}
      full={page.data.full}
      // the layout's tree has the locked pages too: the previous and next page come from the published ones
      footer={isApiPage(page) ? undefined : { items: getDocsNeighbours(page.url) }}
    >
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription className="mb-0">{page.data.description}</DocsDescription>
      <div className="flex flex-row gap-2 items-center border-b pb-6">
        <MarkdownCopyButton markdownUrl={markdownUrl} />
        <ViewOptionsPopover
          markdownUrl={markdownUrl}
          githubUrl={`https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/content/docs/${encodeURI(page.path)}`}
        />
      </div>
      <DocsBody>
        <MDX
          components={getMDXComponents({
            // this allows you to link to other pages with relative file paths
            a: createRelativeLink(source, page),
          })}
        />
      </DocsBody>
    </DocsPage>
  );
}

export function getPageMetadata(page: Page): Metadata {
  return {
    title: page.data.title,
    description: page.data.description,
    openGraph: {
      images: getPageImageUrl(page).url,
    },
  };
}
