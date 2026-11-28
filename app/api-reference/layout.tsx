import { SiteDocsLayout } from '@/components/site-docs-layout';
import { getApiTree } from '@/lib/source';

export default function Layout({ children }: LayoutProps<'/api-reference'>) {
  return (
    <SiteDocsLayout tree={getApiTree()} title="API reference">
      {children}
    </SiteDocsLayout>
  );
}
