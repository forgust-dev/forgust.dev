import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { BookOpen, Braces, Map as MapIcon, Newspaper, ScrollText } from 'lucide-react';
import { Logo } from '@/components/logo';
import { apiRoute, blogRoute, docsEnabled, docsRoute, productRepoUrl } from './shared';

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: <Logo />,
    },
    githubUrl: productRepoUrl,
    links: [
      ...(docsEnabled
        ? [{ text: 'Documentation', url: docsRoute, active: 'nested-url' as const, icon: <BookOpen /> }]
        : []),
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
      {
        text: 'Changelog',
        url: '/changelog',
        icon: <ScrollText />,
      },
      {
        text: 'Blog',
        url: blogRoute,
        active: 'nested-url',
        icon: <Newspaper />,
      },
    ],
  };
}
