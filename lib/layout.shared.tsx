import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { BookOpen, Braces, Map as MapIcon } from 'lucide-react';
import { Logo } from '@/components/logo';
import { apiRoute, productRepoUrl } from './shared';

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
      {
        text: 'API',
        url: apiRoute,
        active: 'nested-url',
        icon: <Braces />,
      },
      {
        text: 'Roadmap',
        url: '/roadmap',
        icon: <MapIcon />,
      },
    ],
  };
}
