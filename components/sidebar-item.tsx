'use client';
import { usePathname } from 'fumadocs-core/framework';
import type * as PageTree from 'fumadocs-core/page-tree';
import { SidebarItem as BaseItem, useFolderDepth } from 'fumadocs-ui/components/sidebar/base';
import { Lock } from 'lucide-react';
import { cn } from '@/lib/cn';

// the look of the docs layout's own items (fumadocs-ui/layouts/docs/slots/sidebar), which a custom
// item replaces
const item =
  'relative flex flex-row items-center gap-2 rounded-lg p-2 text-start text-fd-muted-foreground wrap-anywhere [&_svg]:size-4 [&_svg]:shrink-0';
const link =
  'transition-colors hover:bg-fd-accent/50 hover:text-fd-accent-foreground/80 hover:transition-none data-[active=true]:bg-fd-primary/10 data-[active=true]:text-fd-primary data-[active=true]:hover:transition-colors';
const highlight =
  "data-[active=true]:before:content-[''] data-[active=true]:before:bg-fd-primary data-[active=true]:before:absolute data-[active=true]:before:w-px data-[active=true]:before:inset-y-2.5 data-[active=true]:before:inset-s-2.5";

const offset = (depth: number) => `calc(${2 + 3 * depth} * var(--spacing))`;
const normalize = (url: string) => (url.length > 1 && url.endsWith('/') ? url.slice(0, -1) : url);

/**
 * A page of the docs' sidebar. One still being written (`locked`, see `getDocsTree` in lib/source.ts)
 * has no page: it is shown greyed out with a lock, and leads nowhere.
 */
export function SidebarItem({ item: node }: { item: PageTree.Item }) {
  const depth = useFolderDepth();
  const pathname = usePathname();
  const style = { paddingInlineStart: offset(depth) };

  if ('locked' in node && node.locked) {
    return (
      <span
        aria-disabled="true"
        title="Coming soon"
        className={cn(item, 'cursor-not-allowed select-none opacity-50')}
        style={style}
      >
        {node.icon}
        {node.name}
        <Lock aria-label="Coming soon" className="ms-auto size-3!" />
      </span>
    );
  }

  return (
    <BaseItem
      href={node.url}
      external={node.external}
      active={normalize(node.url) === normalize(pathname)}
      icon={node.icon}
      className={cn(item, link, depth >= 1 && highlight)}
      style={style}
    >
      {node.name}
    </BaseItem>
  );
}
