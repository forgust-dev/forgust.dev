import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** A browser window around a screenshot or a live page. */
export function BrowserFrame({
  url,
  badge,
  className,
  style,
  children,
}: {
  url: string;
  /** On the right of the bar. */
  badge?: ReactNode;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <div
      style={style}
      className={cn(
        // the app has the palette of the page around it: a dark bar, a firm edge and a deep shadow
        // set its screen apart from the paper
        'overflow-hidden rounded-xl border border-black/20 bg-fd-card shadow-[0_32px_80px_-24px_rgba(28,25,21,0.45)] dark:border-white/15 dark:shadow-[0_32px_90px_-24px_rgba(255,101,0,0.22)]',
        className,
      )}
    >
      <div className="flex h-10 items-center gap-2 bg-[#1c1915] px-4 dark:bg-[#20232b]">
        <span className="size-2.5 shrink-0 rounded-full bg-white/25" />
        <span className="size-2.5 shrink-0 rounded-full bg-white/25" />
        <span className="size-2.5 shrink-0 rounded-full bg-white/25" />
        <span
          className={cn(
            'ml-3 truncate rounded-md bg-white/10 px-3 py-0.5 font-mono text-xs text-white/70',
            // on a phone the badge leaves it no room
            badge && 'max-sm:hidden',
          )}
        >
          {url}
        </span>
        {badge && <span className="ml-auto shrink-0">{badge}</span>}
      </div>
      {children}
    </div>
  );
}
