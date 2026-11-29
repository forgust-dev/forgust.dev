'use client';
import { Check, CircleDashed, CircleDotDashed, Search, X } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { RoadmapNav } from '@/components/roadmap-nav';
import { cn } from '@/lib/cn';
import { countTasks, type RoadmapSection, type RoadmapTopic } from '@/lib/roadmap';

/**
 * The sections of the roadmap under their bar, and the search that narrows them: a topic stays when
 * every word typed is in its section, its title or its description, and otherwise keeps the tasks that
 * have the missing words. Counts stay those of the whole topic: a search does not change how far it is.
 */
export function RoadmapBoard({ sections }: { sections: RoadmapSection[] }) {
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // a link to a search: /roadmap?q=saml
    const q = new URLSearchParams(window.location.search).get('q');
    if (q) setQuery(q);

    // `/` goes to the search, as in the app
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (target?.closest('input, textarea, select, [contenteditable]')) return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener('keydown', onKey);

    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const search = (value: string) => {
    setQuery(value);
    const url = new URL(window.location.href);
    if (value.trim()) url.searchParams.set('q', value.trim());
    else url.searchParams.delete('q');
    window.history.replaceState(window.history.state, '', url);
  };

  const words = useMemo(() => query.toLowerCase().split(/\s+/).filter(Boolean), [query]);
  const shown = useMemo(() => filter(sections, words), [sections, words]);
  const items = useMemo(
    () => shown.map((section) => ({ id: section.id, title: section.title, ...countTasks(section.whole) })),
    [shown],
  );
  const all = countTasks(sections.flatMap((section) => section.topics));
  const found = countTasks(shown.flatMap((section) => section.topics));

  return (
    <>
      <RoadmapNav items={items}>
        <div className="relative lg:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-fd-muted-foreground"
            aria-hidden
          />
          <input
            ref={input}
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(event) => search(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return;
              search('');
              event.currentTarget.blur();
            }}
            placeholder="Search the roadmap"
            aria-label="Search the roadmap"
            className="h-8 w-full rounded-lg border border-fd-border bg-fd-card pr-8 pl-8 text-sm outline-none [&::-webkit-search-cancel-button]:hidden placeholder:text-fd-muted-foreground focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/25"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                search('');
                input.current?.focus();
              }}
              aria-label="Clear the search"
              className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-md p-1 text-fd-muted-foreground hover:bg-fd-accent hover:text-fd-foreground"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          ) : (
            <kbd
              aria-hidden
              className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-fd-border px-1.5 font-mono text-[0.65rem] text-fd-muted-foreground max-lg:hidden"
            >
              /
            </kbd>
          )}
        </div>
      </RoadmapNav>

      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-fd-muted-foreground">
        <span aria-live="polite">
          {words.length > 0
            ? `${found.total} ${found.total === 1 ? 'task' : 'tasks'} found, ${found.done} of them done.`
            : `${all.done} of ${all.total} tasks done.`}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Check className="size-4 text-fd-primary" strokeWidth={3} aria-hidden /> released
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CircleDotDashed className="size-4 text-amber-600 dark:text-amber-400" aria-hidden /> in progress
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CircleDashed className="size-4 opacity-60" aria-hidden /> to do
        </span>
      </p>

      {shown.map((section) => (
        <Section key={section.id} section={section} words={words} />
      ))}

      {shown.length === 0 && (
        <div className="mt-16 rounded-xl border border-dashed border-fd-border px-6 py-14 text-center">
          <p className="font-display text-lg font-semibold">Nothing on the roadmap matches “{query.trim()}”.</p>
          <p className="mt-2 text-sm text-fd-muted-foreground">
            Try another word, or{' '}
            <button
              type="button"
              onClick={() => search('')}
              className="text-fd-foreground underline underline-offset-4"
            >
              see the whole roadmap
            </button>
            .
          </p>
        </div>
      )}
    </>
  );
}

/** A section as a search leaves it: the topics that stay with the tasks they keep, and `whole`, the same topics untouched. */
type Shown = RoadmapSection & { whole: RoadmapTopic[] };

function filter(sections: RoadmapSection[], words: string[]): Shown[] {
  if (words.length === 0) return sections.map((section) => ({ ...section, whole: section.topics }));
  const missing = (text: string, from: string[]) => from.filter((word) => !text.toLowerCase().includes(word));

  return sections.flatMap((section) => {
    const whole: RoadmapTopic[] = [];
    const topics = section.topics.flatMap((topic) => {
      // the words the section and the topic do not have are asked of each task
      const left = missing(`${section.title} ${topic.title} ${topic.description ?? ''}`, words);
      const tasks = left.length === 0 ? topic.tasks : topic.tasks.filter((task) => !missing(task.title, left).length);
      if (tasks.length === 0) return [];
      whole.push(topic);

      return [{ ...topic, tasks }];
    });

    return topics.length > 0 ? [{ ...section, topics, whole }] : [];
  });
}

/** `text` with the words searched for marked. */
function Marked({ text, words }: { text: string; words: string[] }) {
  if (words.length === 0) return text;
  const pattern = new RegExp(`(${words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  const parts: ReactNode[] = [];
  let at = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > at) parts.push(text.slice(at, match.index));
    parts.push(
      <mark key={match.index} className="rounded-sm bg-brand-soft text-brand-ink">
        {match[0]}
      </mark>,
    );
    at = match.index + match[0].length;
  }
  parts.push(text.slice(at));

  return parts;
}

function Section({ section, words }: { section: Shown; words: string[] }) {
  const count = countTasks(section.whole);
  const whole = (topic: RoadmapTopic) => section.whole.find((other) => other.title === topic.title) ?? topic;
  const done = (topic: RoadmapTopic) => isDone(whole(topic));

  return (
    <section id={section.id} aria-labelledby={`${section.id}-title`} className="mt-20 scroll-mt-44 lg:scroll-mt-32">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 border-b border-fd-border pb-6">
        <div className="max-w-2xl">
          <h2 id={`${section.id}-title`} className="font-display text-3xl font-bold tracking-tight">
            <Marked text={section.title} words={words} />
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
        {[...section.topics.filter((topic) => !done(topic)), ...section.topics.filter(done)].map((topic) => (
          <Topic key={topic.title} topic={topic} whole={whole(topic)} words={words} />
        ))}
      </div>
    </section>
  );
}

function isDone(topic: RoadmapTopic) {
  return topic.tasks.length > 0 && topic.tasks.every((task) => task.done);
}

function Topic({ topic, whole, words }: { topic: RoadmapTopic; whole: RoadmapTopic; words: string[] }) {
  const count = countTasks([whole]);
  const hidden = whole.tasks.length - topic.tasks.length;

  return (
    <article className="rounded-xl border border-fd-border bg-fd-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-lg font-semibold">
          <Marked text={topic.title} words={words} />
        </h3>
        {isDone(whole) ? (
          <span className="shrink-0 rounded-full bg-brand-soft px-2 py-0.5 font-mono text-xs text-brand-ink">Done</span>
        ) : (
          <Count {...count} />
        )}
      </div>
      {topic.description && (
        <p className="mt-1 text-sm text-fd-muted-foreground">
          <Marked text={topic.description} words={words} />
        </p>
      )}
      <ul className="mt-4 space-y-2.5 text-sm">
        {topic.tasks.map((task) => (
          <li key={task.title} className="flex gap-3">
            {/* a mark, not a box: nothing here is to tick */}
            {task.done ? (
              <Check className="mt-0.5 size-4 shrink-0 text-fd-primary" strokeWidth={3} aria-hidden />
            ) : task.wip ? (
              <CircleDotDashed className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
            ) : (
              <CircleDashed className="mt-0.5 size-4 shrink-0 text-fd-muted-foreground/60" aria-hidden />
            )}
            <span className={cn(task.done && 'text-fd-muted-foreground')}>
              <span className="sr-only">{task.done ? 'Done: ' : task.wip ? 'In progress: ' : 'To do: '}</span>
              <Marked text={task.title} words={words} />
            </span>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <p className="mt-3 pl-7 text-xs text-fd-muted-foreground">
          and {hidden} other {hidden === 1 ? 'task' : 'tasks'}
        </p>
      )}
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
