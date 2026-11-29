import type { Metadata } from 'next';
import { RoadmapBoard } from '@/components/roadmap-board';
import { roadmap } from '@/lib/roadmap';
import { productRepoUrl } from '@/lib/shared';

export const metadata: Metadata = {
  title: 'Roadmap',
  description: 'What Forgust is working on, section by section, and how far each one is.',
};

export default function RoadmapPage() {
  return (
    <main className="mx-auto w-full max-w-(--fd-layout-width) flex-1 px-4 py-16 sm:py-20">
      <header className="max-w-2xl">
        <p className="mb-3 font-mono text-xs font-medium tracking-wider text-brand-ink uppercase">Roadmap</p>
        <h1 className="font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">
          What comes next, and how far it is
        </h1>
        <p className="mt-4 text-lg text-fd-muted-foreground text-pretty">
          A task is ticked once it is in a release, and finished topics stay listed. Nothing here has a date: the order
          inside a section is roughly the order of work.
        </p>
      </header>

      <RoadmapBoard sections={roadmap} />

      <p className="mt-20 border-t border-fd-border pt-8 text-sm text-fd-muted-foreground">
        Missing something? Open an issue on{' '}
        <a href={`${productRepoUrl}/issues`} className="text-fd-foreground underline underline-offset-4">
          GitHub
        </a>
        .
      </p>
    </main>
  );
}
