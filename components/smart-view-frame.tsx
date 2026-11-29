'use client';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { BrowserFrame } from '@/components/browser-frame';

/** Under this width the map keeps its own size and scrolls by touch, as `assay view` does on a phone. */
const FIT_FROM = 900;
/** The width of the panel of a chosen block, in the page's pixels: its `aside { width }`. */
const PANEL = 360;
/** What the window keeps for itself, in pixels: the navigation bar (56), the bar of the frame (40) and a margin. */
const AROUND = 56 + 40 + 40;
/** A short window does not shrink the map under this share of the scale its width gives: it stays readable. */
const SMALLEST = 0.6;

type Size = { width: number; height: number; scale: number };

/**
 * The page `assay view` writes, shown whole in a browser window: drawn at the width its map needs at
 * full size next to the panel of a chosen block, tall enough for all of it, then scaled down to the
 * room there is, in width and in the height of the window. Nothing scrolls, the whole map is on one
 * screen, and choosing a block opens its panel without the map changing size: on its own, the page
 * shrinks its map to make room for the panel. `scripts/gen-smart-view.sh` checks the page has what is
 * measured here.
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
  const [size, setSize] = useState<Size | null>(null);

  useEffect(() => {
    const iframe = frame.current;
    const box = wrapper.current;
    if (!iframe || !box) return;

    const measure = () => {
      const doc = iframe.contentDocument;
      const canvas = doc?.getElementById('canvas');
      // the window's two borders are in the room too
      const room = box.clientWidth - 2;
      let next: Size | null = null;
      if (doc && canvas && room >= FIT_FROM) {
        const width = Math.max(room, Math.ceil(Number.parseFloat(canvas.style.width || '0')) + PANEL + 16);
        const parts = ['stage', 'loose', 'notes'].map((id) => doc.getElementById(id)?.offsetHeight ?? 0);
        const height = (doc.querySelector('header')?.offsetHeight ?? 0) + parts.reduce((a, b) => a + b, 0) + 40;
        const fit = room / width;
        next = {
          width,
          height,
          scale: Math.max(Math.min(fit, (window.innerHeight - AROUND) / height), fit * SMALLEST),
        };
      }
      // the same size again is no new render (the observer below fires on the height set here)
      setSize((size) =>
        size?.width === next?.width && size?.height === next?.height && size?.scale === next?.scale ? size : next,
      );
    };
    const onClick = () => requestAnimationFrame(measure);
    let listening: Document | null = null;
    const ready = () => {
      const doc = iframe.contentDocument;
      if (!doc?.getElementById('canvas')) return;
      if (listening !== doc) {
        // a block chosen or closed: measured again, should the page's height follow
        listening?.removeEventListener('click', onClick);
        doc.addEventListener('click', onClick);
        listening = doc;
      }
      measure();
      // once more at its own width: the map lays itself out again there
      requestAnimationFrame(() => requestAnimationFrame(measure));
    };

    iframe.addEventListener('load', ready);
    ready();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    // the height of the window counts too
    window.addEventListener('resize', measure);

    return () => {
      iframe.removeEventListener('load', ready);
      listening?.removeEventListener('click', onClick);
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  return (
    // the room there is: the window is as wide as the scaled map, in its middle
    <div ref={wrapper}>
      <BrowserFrame
        url={url}
        badge={badge}
        className="mx-auto"
        // the borders of the window are not the map's
        style={size ? { width: Math.ceil(size.width * size.scale) + 2 } : undefined}
      >
        <div className="overflow-hidden" style={size ? { height: size.height * size.scale } : undefined}>
          <iframe
            ref={frame}
            src={src}
            title={title}
            loading="lazy"
            className="block h-[560px] w-full [color-scheme:light] dark:[color-scheme:dark]"
            style={
              size
                ? { width: size.width, height: size.height, transform: `scale(${size.scale})`, transformOrigin: '0 0' }
                : undefined
            }
          />
        </div>
      </BrowserFrame>
    </div>
  );
}
