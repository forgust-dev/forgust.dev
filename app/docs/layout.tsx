import { SiteDocsLayout } from '@/components/site-docs-layout';
import { getDocsTree } from '@/lib/source';

export default function Layout({ children }: LayoutProps<'/docs'>) {
  return (
    <SiteDocsLayout tree={getDocsTree()} title="Documentation">
      {children}
    </SiteDocsLayout>
  );
}
