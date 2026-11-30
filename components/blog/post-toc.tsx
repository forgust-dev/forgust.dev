'use client';
import { AnchorProvider, type TableOfContents, TOCItem } from 'fumadocs-core/toc';

/** "On this page" of a post, the section being read marked as it scrolls. */
export function PostToc({ toc }: { toc: TableOfContents }) {
  const items = toc.filter((item) => item.depth <= 2);
  if (items.length === 0) return null;

  return (
    <AnchorProvider toc={items} single>
      <nav aria-label="On this page">
        <p className="mb-3 font-mono text-xs font-medium tracking-wider text-fd-muted-foreground uppercase">
          On this page
        </p>
        <ol className="space-y-0.5 border-l border-fd-border text-sm">
          {items.map((item) => (
            <li key={item.url}>
              <TOCItem
                href={item.url}
                className="-ml-px block border-l-2 border-transparent py-1 pl-3 text-fd-muted-foreground transition-colors hover:text-fd-foreground data-[active=true]:border-brand data-[active=true]:font-medium data-[active=true]:text-brand-ink"
              >
                {item.title}
              </TOCItem>
            </li>
          ))}
        </ol>
      </nav>
    </AnchorProvider>
  );
}
