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
        'overflow-hidden rounded-xl border border-fd-border bg-fd-card shadow-2xl shadow-black/10 dark:shadow-black/50',
        className,
      )}
    >
      {/* `h-10`: components/smart-view-frame.tsx counts it in the room the map has */}
      <div className="flex h-10 items-center gap-2 border-b border-fd-border px-4">
        <span className="size-2.5 rounded-full bg-fd-border" />
        <span className="size-2.5 rounded-full bg-fd-border" />
        <span className="size-2.5 rounded-full bg-fd-border" />
        <span className="ml-3 truncate rounded-md bg-fd-muted px-3 py-0.5 font-mono text-xs text-fd-muted-foreground">
          {url}
        </span>
        {badge && <span className="ml-auto shrink-0">{badge}</span>}
      </div>
      {children}
    </div>
  );
}
