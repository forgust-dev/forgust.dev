import { Check } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { cn } from '@/lib/cn';
import { countTasks, type RoadmapSection, type RoadmapTopic, roadmap } from '@/lib/roadmap';
import { productRepoUrl } from '@/lib/shared';

export const metadata: Metadata = {
  title: 'Roadmap',
  description: 'What Forgust is working on, section by section, and how far each one is.',
};

export default function RoadmapPage() {
  const all = countTasks(roadmap.flatMap((section) => section.topics));

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-16 sm:px-6 sm:py-20">
      <header className="max-w-2xl">
        <p className="mb-3 font-mono text-xs font-medium tracking-wider text-brand-ink uppercase">Roadmap</p>
        <h1 className="font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">
          What comes next, and how far it is
        </h1>
        <p className="mt-4 text-lg text-fd-muted-foreground text-pretty">
          A task is ticked once it is in a release, and finished topics stay listed. Nothing here has a date: the order
          inside a section is roughly the order of work. What Forgust does today is in the{' '}
          <Link href="/docs/project/roadmap" className="text-fd-foreground underline underline-offset-4">
            status page
          </Link>
          .
        </p>
      </header>

      <nav aria-label="Sections" className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {roadmap.map((section) => {
          const count = countTasks(section.topics);

          return (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="rounded-xl border border-fd-border bg-fd-card p-4 transition-colors hover:border-brand-ink/50"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-display font-semibold">{section.title}</span>
                <Count {...count} />
              </span>
              <Progress {...count} className="mt-3" />
            </a>
          );
        })}
      </nav>
      <p className="mt-4 text-sm text-fd-muted-foreground">
        {all.done} of {all.total} tasks done.
      </p>

      {roadmap.map((section) => (
        <Section key={section.id} section={section} />
      ))}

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

function Section({ section }: { section: RoadmapSection }) {
  const count = countTasks(section.topics);

  return (
    <section id={section.id} aria-labelledby={`${section.id}-title`} className="mt-20 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 border-b border-fd-border pb-6">
        <div className="max-w-2xl">
          <h2 id={`${section.id}-title`} className="font-display text-3xl font-bold tracking-tight">
            {section.title}
          </h2>
          <p className="mt-2 text-fd-muted-foreground text-pretty">{section.description}</p>
        </div>
        <div className="w-full sm:w-56">
          <Count {...count} />
          <Progress {...count} className="mt-2" />
        </div>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {/* what is left to do first, finished topics after */}
        {[...section.topics.filter((topic) => !isDone(topic)), ...section.topics.filter(isDone)].map((topic) => (
          <Topic key={topic.title} topic={topic} />
        ))}
      </div>
    </section>
  );
}

function isDone(topic: RoadmapTopic) {
  return topic.tasks.every((task) => task.done);
}

function Topic({ topic }: { topic: RoadmapTopic }) {
  const count = countTasks([topic]);

  return (
    <article className="rounded-xl border border-fd-border bg-fd-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-lg font-semibold">{topic.title}</h3>
        {isDone(topic) ? (
          <span className="shrink-0 rounded-full bg-brand-soft px-2 py-0.5 font-mono text-xs text-brand-ink">Done</span>
        ) : (
          <Count {...count} />
        )}
      </div>
      {topic.description && <p className="mt-1 text-sm text-fd-muted-foreground">{topic.description}</p>}
      <ul className="mt-4 space-y-2.5 text-sm">
        {topic.tasks.map((task) => (
          <li key={task.title} className="flex gap-3">
            <span
              className={cn(
                'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border',
                task.done
                  ? 'border-fd-primary bg-fd-primary text-fd-primary-foreground'
                  : 'border-fd-muted-foreground/50',
              )}
            >
              {task.done && <Check className="size-3" strokeWidth={3} aria-hidden />}
            </span>
            <span className={cn(task.done && 'text-fd-muted-foreground')}>
              <span className="sr-only">{task.done ? 'Done: ' : 'To do: '}</span>
              {task.title}
            </span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function Count({ done, total }: { done: number; total: number }) {
  return (
    <span className="shrink-0 font-mono text-xs text-fd-muted-foreground tabular-nums">
      {done} / {total}
    </span>
  );
}

function Progress({ done, total, className }: { done: number; total: number; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-label={`${done} of ${total} tasks done`}
      className={cn('h-1.5 overflow-hidden rounded-full bg-fd-muted', className)}
    >
      <div className="h-full rounded-full bg-fd-primary" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
    </div>
  );
}
