'use client';
import { useId, useState } from 'react';
import { BrowserFrame } from '@/components/browser-frame';
import { Screenshot } from '@/components/logo';
import { cn } from '@/lib/cn';

export type ScreenshotView = { label: string; screenshot: string; url: string };

/** Screenshots of one page's tabs in a browser window, switched from its bar, which shows the address of each. */
export function ScreenshotTabs({ views, alt }: { views: ScreenshotView[]; alt: string }) {
  const [shown, setShown] = useState(0);
  const id = useId();

  return (
    <BrowserFrame
      url={views[shown].url}
      badge={
        <span role="tablist" aria-label={alt} className="flex gap-1 rounded-md bg-white/10 p-0.5">
          {views.map((view, i) => (
            <button
              key={view.screenshot}
              type="button"
              role="tab"
              id={`${id}-tab-${i}`}
              aria-selected={i === shown}
              aria-controls={`${id}-panel`}
              onClick={() => setShown(i)}
              className={cn(
                'rounded px-2.5 py-0.5 text-xs font-medium transition-colors',
                i === shown ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white',
              )}
            >
              {view.label}
            </button>
          ))}
        </span>
      }
    >
      {/* all of them in one cell: the frame keeps its height, and the next one is already loaded */}
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${shown}`} className="grid">
        {views.map((view, i) => (
          <div
            key={view.screenshot}
            className={cn('[grid-area:1/1]', i !== shown && 'invisible')}
            aria-hidden={i !== shown}
          >
            <Screenshot name={view.screenshot} alt={`${alt}: ${view.label}`} className="h-auto w-full" />
          </div>
        ))}
      </div>
    </BrowserFrame>
  );
}
