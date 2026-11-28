import { DocsBody, DocsDescription, DocsPage, DocsTitle } from 'fumadocs-ui/layouts/docs/page';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { MethodBadge } from '@/components/method-badge';
import { getApiGroupOperations } from '@/lib/source';

/** The landing page of a group of the API reference: its operations, as in the sidebar. */
export function ApiGroupPage({ page }: { page: { url: string; data: { title?: string; description?: string } } }) {
  const operations = getApiGroupOperations(page);

  return (
    <DocsPage tableOfContent={{ enabled: false }} tableOfContentPopover={{ enabled: false }}>
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      <DocsBody>
        <ul className="not-prose divide-y divide-fd-border overflow-hidden rounded-xl border border-fd-border">
          {operations.map((op) => (
            <li key={op.url}>
              <Link
                href={op.url}
                className="grid grid-cols-[3.5rem_1fr] gap-x-3 px-4 py-3 transition-colors hover:bg-fd-accent/50"
              >
                <MethodBadge method={op.method} className="pt-0.5" />
                <span className="min-w-0">
                  <span className="block font-medium">{op.title}</span>
                  <code className="block font-mono text-xs text-fd-muted-foreground wrap-anywhere">
                    {breakable(op.path.replace(/^\/api\/v1/, ''))}
                  </code>
                  {op.description && (
                    <span className="mt-1 block text-sm text-fd-muted-foreground">
                      {inlineCode(op.description.split('\n\n')[0])}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-sm text-fd-muted-foreground">
          Routes are under <code>/api/v1</code> of your instance.
        </p>
      </DocsBody>
    </DocsPage>
  );
}

/** A route that wraps after its slashes on narrow screens, not inside a segment. */
function breakable(route: string): ReactNode[] {
  return route.split('/').flatMap((segment, i) =>
    // biome-ignore lint/suspicious/noArrayIndexKey: the segments of one route, in order
    i === 0 ? [segment] : [<wbr key={i} />, `/${segment}`],
  );
}

/** A description is Markdown: its `code` spans, the only marks the summaries use, shown as code. */
function inlineCode(text: string): ReactNode[] {
  return text.split('`').map((part, i) =>
    i % 2 === 1 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one string, in order
      <code key={i} className="font-mono text-xs">
        {part}
      </code>
    ) : (
      part
    ),
  );
}
