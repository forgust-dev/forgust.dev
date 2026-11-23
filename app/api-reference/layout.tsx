import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { baseOptions } from '@/lib/layout.shared';
import { getApiTree } from '@/lib/source';

export default function Layout({ children }: LayoutProps<'/api-reference'>) {
  return (
    <DocsLayout tree={getApiTree()} {...baseOptions()}>
      {children}
    </DocsLayout>
  );
}
