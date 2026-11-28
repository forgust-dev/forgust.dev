import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import type { CSSProperties } from 'react';
import { baseOptions } from '@/lib/layout.shared';
import { source } from '@/lib/source';

/** The height of the site's navigation bar, which the sidebar and the table of contents stick under. */
const navHeight = '3.5rem';

export default function Layout({ children }: LayoutProps<'/docs'>) {
  const tree = source.getPageTree();
  // while the API reference is the only folder, its pages are the sidebar: no folder to unfold first
  const [only] = tree.children;
  const pages = tree.children.length === 1 && only.type === 'folder' ? only.children : tree.children;

  return (
    // the navigation bar of the landing page and the roadmap, with the docs layout under it
    <HomeLayout {...baseOptions()}>
      <DocsLayout
        tree={{ ...tree, children: pages }}
        // on a phone, the bar that opens the sidebar
        nav={{ title: 'API reference' }}
        searchToggle={{ enabled: false }}
        themeSwitch={{ enabled: false }}
        containerProps={{
          style: { '--fd-banner-height': navHeight } as CSSProperties,
        }}
      >
        {children}
      </DocsLayout>
    </HomeLayout>
  );
}
