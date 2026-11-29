'use client';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { BrowserFrame } from '@/components/browser-frame';

/** Under this width the page keeps a fixed height and scrolls by touch, as `assay view` does on a phone. */
const FIT_FROM = 900;
/** The most the frame is given: a taller map scrolls in it. */
const TALLEST = 1200;

/**
 * The page `assay view` writes, in a browser window, at its own size: as wide as the room there is,
 * its text as large as in the app, and as tall as its map, which the page itself scales to its width
 * (never under the scale it stays readable at: a wider map scrolls sideways). Choosing a block opens
 * its panel beside the map, which the page then makes room for, as in the app; the frame keeps the
 * height it had, so that nothing under it moves. `scripts/gen-smart-view.sh` checks the page has what
 * is measured here.
 */
export function SmartViewFrame({
  src,
  title,
  url,
  badge,
}: {
  src: string;
  title: string;
  /** The address and the badge of the window's bar. */
  url: string;
  badge?: ReactNode;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  /** The height of the page, once it has laid its map out; none on a phone. */
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    const iframe = frame.current;
    const box = wrapper.current;
    if (!iframe || !box) return;
    /** A block was chosen: the map shrinks beside its panel, and the frame keeps its height. */
    let used = false;

    const measure = () => {
      const doc = iframe.contentDocument;
      // the window's two borders are in the room too
      if (!doc?.getElementById('canvas') || box.clientWidth - 2 < FIT_FROM) return setHeight(null);
      if (used) return;
      const parts = ['stage', 'loose'].map((id) => doc.getElementById(id)?.offsetHeight ?? 0);
      const all = (doc.querySelector('header')?.offsetHeight ?? 0) + parts.reduce((a, b) => a + b, 0) + 40;
      setHeight(Math.min(all, TALLEST));
    };
    const onUse = () => {
      used = true;
    };
    let listening: Document | null = null;
    const ready = () => {
      const doc = iframe.contentDocument;
      if (!doc?.getElementById('canvas')) return;
      if (listening !== doc) {
        listening?.removeEventListener('pointerdown', onUse);
        doc.addEventListener('pointerdown', onUse);
        listening = doc;
      }
      measure();
      // once more after the page has fitted its map to the width it was given
      requestAnimationFrame(() => requestAnimationFrame(measure));
    };

    iframe.addEventListener('load', ready);
    ready();
    // another width: the map is fitted again, and the frame follows whatever was chosen
    const observer = new ResizeObserver(() => {
      used = false;
      requestAnimationFrame(() => requestAnimationFrame(measure));
    });
    observer.observe(box);

    return () => {
      iframe.removeEventListener('load', ready);
      listening?.removeEventListener('pointerdown', onUse);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={wrapper}>
      <BrowserFrame
        url={url}
        badge={badge}
        // marked as the real thing, to use
        className="border-brand/40 ring-4 ring-brand/10"
      >
        <iframe
          ref={frame}
          src={src}
          title={title}
          loading="lazy"
          className="block h-[560px] w-full [color-scheme:light] dark:[color-scheme:dark]"
          style={height ? { height } : undefined}
        />
      </BrowserFrame>
    </div>
  );
}
