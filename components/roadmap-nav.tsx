'use client';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

export type RoadmapNavItem = { id: string; title: string; done: number; total: number };

/**
 * The sections of the roadmap, in a bar that stays under the navigation bar: the section being read
 * is marked, and each goes to its section. Its `children` (the search) stay on its right.
 */
export function RoadmapNav({ items, children }: { items: RoadmapNavItem[]; children?: ReactNode }) {
  const [active, setActive] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    // the section that crosses a line a third of the way down the window
    const crossing = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) crossing.add(entry.target.id);
          else crossing.delete(entry.target.id);
        }
        // none above the first section and under the last
        setActive(items.find((item) => crossing.has(item.id))?.id ?? null);
      },
      { rootMargin: '-33% 0px -67% 0px' },
    );
    for (const { id } of items) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }

    return () => observer.disconnect();
  }, [items]);

  useEffect(() => {
    // on a phone the bar scrolls sideways: the marked section stays in sight
    const list = listRef.current;
    const link = active && document.getElementById(`nav-${active}`);
    if (!list || !link) return;
    // set, not `scrollIntoView`: a second scroll would cut short the page gliding to a section
    list.scrollLeft = link.offsetLeft - (list.clientWidth - link.offsetWidth) / 2;
  }, [active]);

  return (
    <nav
      aria-label="Sections"
      className="sticky top-14 z-30 -mx-4 mt-10 flex flex-col gap-x-4 border-y border-fd-border bg-fd-background/90 px-4 backdrop-blur lg:flex-row lg:items-start"
    >
      {children && <div className="shrink-0 pt-2 lg:order-2 lg:py-2">{children}</div>}
      <ul
        ref={listRef}
        // wide enough, every section shows, on two lines if they must; on a phone the bar scrolls sideways,
        // and fades on the right to say so
        className="relative flex min-w-0 flex-1 gap-1 py-2 max-sm:overflow-x-auto max-sm:pr-10 max-sm:[mask-image:linear-gradient(to_right,black_calc(100%-3rem),transparent)] max-sm:[scrollbar-width:none] sm:flex-wrap max-sm:[&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => (
          <li key={item.id} className="shrink-0">
            <a
              id={`nav-${item.id}`}
              href={`#${item.id}`}
              aria-current={active === item.id ? 'location' : undefined}
              className={cn(
                'flex items-baseline gap-1.5 rounded-lg px-2.5 py-1 text-sm font-medium whitespace-nowrap transition-colors',
                active === item.id
                  ? 'bg-brand-soft text-brand-ink'
                  : 'text-fd-muted-foreground hover:bg-fd-accent hover:text-fd-foreground',
              )}
            >
              {item.title}
              <span className="font-mono text-xs tabular-nums opacity-70">
                {item.done}/{item.total}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
