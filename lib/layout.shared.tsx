import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { BookOpen, Braces, Map as MapIcon } from 'lucide-react';
import { Logo } from '@/components/logo';
import { apiRoute, docsEnabled, docsRoute, productRepoUrl } from './shared';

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
        // with the guides published, the API reference is a part of them: only Documentation is marked
        active: docsEnabled ? 'none' : 'nested-url',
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
