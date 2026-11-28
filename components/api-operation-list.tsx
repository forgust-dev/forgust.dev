import type { ReactNode } from 'react';
import { MethodBadge } from '@/components/method-badge';
import { routeOf } from '@/lib/openapi-document';
import type { ApiOperation } from '@/lib/source';

/** The operations of a group of the API reference, above them: each goes to its section of the page. */
export function ApiOperationList({ operations }: { operations: ApiOperation[] }) {
  return (
    <nav aria-label="Operations" className="not-prose mb-10">
      <ul className="grid gap-px overflow-hidden rounded-xl border border-fd-border bg-fd-border sm:grid-cols-2">
        {operations.map((op) => (
          <li key={`${op.method} ${op.path}`} className="bg-fd-card">
            <a
              href={op.anchor}
              className="grid h-full grid-cols-[3.25rem_1fr] gap-x-2 px-4 py-2.5 transition-colors hover:bg-fd-accent/50"
            >
              <MethodBadge method={op.method} className="pt-0.5" />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{op.title}</span>
                <code className="block font-mono text-xs text-fd-muted-foreground wrap-anywhere">
                  {breakable(routeOf(op.path))}
                </code>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** A route that wraps after its slashes on narrow screens, not inside a segment. */
function breakable(route: string): ReactNode[] {
  return route.split('/').flatMap((segment, i) =>
    // biome-ignore lint/suspicious/noArrayIndexKey: the segments of one route, in order
    i === 0 ? [segment] : [<wbr key={i} />, `/${segment}`],
  );
}
