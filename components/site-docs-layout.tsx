import type * as PageTree from 'fumadocs-core/page-tree';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import type { CSSProperties, ReactNode } from 'react';
import { SidebarItem } from '@/components/sidebar-item';
import { baseOptions } from '@/lib/layout.shared';

/** The height of the home layout's navigation bar (its `h-14`), which the sidebar and the table of contents stick under. */
const navHeight = '3.5rem';

/**
 * The layout of the documentation and of the API reference: the navigation bar of the landing page
 * and the roadmap, with the sidebar and the page under it.
 */
export function SiteDocsLayout({ tree, title, children }: { tree: PageTree.Root; title: string; children: ReactNode }) {
  return (
    <HomeLayout {...baseOptions()}>
      <DocsLayout
        tree={tree}
        // on a phone, the bar that opens the sidebar
        nav={{ title }}
        // always there: no button to fold it away
        // locked pages are shown, not linked (components/sidebar-item.tsx)
        sidebar={{ collapsible: false, components: { Item: SidebarItem } }}
        searchToggle={{ enabled: false }}
        themeSwitch={{ enabled: false }}
        containerProps={{ style: { '--fd-banner-height': navHeight } as CSSProperties }}
      >
        {children}
      </DocsLayout>
    </HomeLayout>
  );
}
