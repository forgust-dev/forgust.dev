import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { BookOpen } from 'lucide-react';
import { Logo } from '@/components/logo';
import { productRepoUrl } from './shared';

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: <Logo />,
    },
    githubUrl: productRepoUrl,
    links: [
      {
        text: 'Documentation',
        url: '/docs',
        active: 'nested-url',
        icon: <BookOpen />,
      },
    ],
  };
}
