'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

export type PathStep = { id: string; name: string };

/**
 * The steps of the landing page's path, in a bar that stays under the navigation bar for as long as the
 * path lasts, with the one being read marked. Each is a link to its section, which has the step's id.
 */
export function PathNav({ steps }: { steps: PathStep[] }) {
  const [current, setCurrent] = useState(0);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const sections = steps.map((step) => document.getElementById(step.id));
    // the step read is the one that crosses a line a third of the way down the window
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) setCurrent(sections.indexOf(entry.target as HTMLElement));
      },
      { rootMargin: '-33% 0px -66% 0px' },
    );
    for (const section of sections) if (section) observer.observe(section);

    return () => observer.disconnect();
  }, [steps]);

  useEffect(() => {
    // on a phone the bar is wider than the window: the step read stays in its middle. Only the bar is
    // scrolled: `scrollIntoView` would move the page too
    const bar = list.current;
    const item = bar?.children[current] as HTMLElement | undefined;
    if (bar && item) bar.scrollTo({ left: item.offsetLeft - (bar.clientWidth - item.offsetWidth) / 2 });
  }, [current]);

  return (
    <nav
      aria-label="The steps of the path"
      className="sticky top-14 z-20 border-y border-fd-border bg-fd-background/85 backdrop-blur"
    >
      <ol
        ref={list}
        className="relative mx-auto flex w-full max-w-(--fd-layout-width) overflow-x-auto px-4 [scrollbar-width:none] lg:justify-between"
      >
        {steps.map((step, i) => (
          <li key={step.id} className="shrink-0">
            <a
              href={`#${step.id}`}
              aria-current={i === current ? 'step' : undefined}
              className={cn(
                'flex h-12 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors',
                i === current
                  ? 'border-brand text-fd-foreground'
                  : 'border-transparent text-fd-muted-foreground hover:text-fd-foreground',
              )}
            >
              <span className={cn('font-mono text-xs', i <= current && 'text-brand-ink')}>{i + 1}</span>
              {step.name}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
