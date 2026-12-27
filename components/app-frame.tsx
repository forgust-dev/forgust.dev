'use client';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { BrowserFrame } from '@/components/browser-frame';

/** The room the page of the app is drawn in, in its own pixels: what a laptop leaves it beside its sidebar. */
const WIDTH = 1120;
/** Its height until the page says its own, and the most it is given: a longer page scrolls in the frame. */
const HEIGHT = 820;
const TALLEST = 1200;
/** Under this room the app is drawn at the room's width, where it has its phone layout. */
const SCALE_FROM = 700;
const PHONE_HEIGHT = 640;
type Size = { width: number; height: number; scale: number };

/**
 * A recording of Forgust's own app (public/app-demo, written by scripts/gen-app-demo.sh), to use, in a
 * browser window, the page without the app's bars: drawn at a laptop's width and as tall as the page it
 * starts on, then scaled down to the width there is: as wide as the navigation bar, with nothing to
 * scroll on that page. A longer one opened from it (a job's log) scrolls in the frame, which keeps
 * its size.
 */
export function AppFrame({
  page,
  drawn = '.pipeline-graph',
  tallest = TALLEST,
  title,
  url,
  badge,
}: {
  /** The page of the app to start on: one of the recorded ones. */
  page: string;
  /** What the page shows once it has drawn, when its height is its own: a pipeline's graph by default. */
  drawn?: string;
  /** The most height it is given, in the app's pixels: the rest of the page scrolls in the frame. */
  tallest?: number;
  title: string;
  /** The address and the badge of the window's bar. */
  url: string;
  badge?: ReactNode;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  /** The height of the first page, once it has drawn. */
  const [tall, setTall] = useState(Math.min(HEIGHT, tallest));
  /** Whether the app is asked for yet. */
  const [started, setStarted] = useState(false);

  useEffect(() => {
    // ahead of the visitor, and not before they come: the app is heavy, so it loads when its frame is in
    // the window or, from their first scroll on, when it is a few screens away, to be drawn when they
    // reach it. Who stays at the top of the page never pays for it
    const box = wrapper.current;
    if (!box) return;
    let observer: IntersectionObserver | undefined;
    let quiet = 0;
    const watch = (rootMargin: string) => {
      observer?.disconnect();
      observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          observer?.disconnect();
          window.removeEventListener('scroll', scrolled);
          setStarted(true);
        },
        { rootMargin },
      );
      observer.observe(box);
    };
    const scrolled = () => watch('200% 0px');
    // once the page around it has loaded, in a quiet moment
    const start = () => {
      quiet = window.setTimeout(() => {
        if (window.scrollY > 0) {
          scrolled();
          return;
        }
        window.addEventListener('scroll', scrolled, { once: true, passive: true });
        watch('0px');
      }, 300);
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });

    return () => {
      window.removeEventListener('load', start);
      window.removeEventListener('scroll', scrolled);
      window.clearTimeout(quiet);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    const iframe = frame.current;
    if (!iframe) return;
    let stop = () => {};
    const watch = () => {
      stop();
      const doc = iframe.contentDocument;
      const view = iframe.contentWindow as (Window & typeof globalThis) | null;
      if (!doc?.body || !view) return;
      const read = () => {
        // the page of the app (its `.page`), once it has drawn what it is for
        const content = doc.querySelector(drawn)?.closest('.page');
        if (content) setTall(Math.min(Math.ceil(content.getBoundingClientRect().bottom + view.scrollY), tallest));
      };
      // read as the page draws and its fonts arrive, until the visitor's first click: from then on
      // the frame keeps its size, whatever they open
      const observer = new view.MutationObserver(read);
      observer.observe(doc.body, { childList: true, subtree: true });
      const resized = new view.ResizeObserver(read);
      resized.observe(doc.body);
      doc.addEventListener('pointerdown', () => stop(), { once: true });
      stop = () => {
        observer.disconnect();
        resized.disconnect();
      };
      read();
    };
    iframe.addEventListener('load', watch);
    watch();

    return () => {
      iframe.removeEventListener('load', watch);
      stop();
    };
  }, [drawn, tallest]);

  useEffect(() => {
    const box = wrapper.current;
    if (!box) return;
    const measure = () => {
      // the window's two borders are in the room too
      const room = box.clientWidth - 2;
      let next: Size;
      if (room < SCALE_FROM) next = { width: room, height: PHONE_HEIGHT, scale: 1 };
      else {
        const width = Math.max(room, WIDTH);
        const fit = room / width;
        next = {
          width,
          height: tall,
          scale: fit,
        };
      }
      setSize((size) =>
        size?.width === next.width && size.height === next.height && size.scale === next.scale ? size : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);

    return () => observer.disconnect();
  }, [tall]);

  return (
    // the room there is: the window is as wide as the scaled app, in its middle
    <div ref={wrapper}>
      <BrowserFrame
        url={url}
        badge={badge}
        // marked as the real thing, to use
        className="mx-auto border-brand/40 ring-4 ring-brand/10"
        // the borders of the window are not the app's
        style={size ? { width: Math.ceil(size.width * size.scale) + 2 } : undefined}
      >
        <div className="overflow-hidden" style={{ height: size ? size.height * size.scale : PHONE_HEIGHT }}>
          <iframe
            ref={frame}
            src={started ? `/app-demo/index.html#${encodeURIComponent(page)}` : undefined}
            title={title}
            className="block w-full"
            style={
              size
                ? { width: size.width, height: size.height, transform: `scale(${size.scale})`, transformOrigin: '0 0' }
                : { height: PHONE_HEIGHT }
            }
          />
        </div>
      </BrowserFrame>
    </div>
  );
}
