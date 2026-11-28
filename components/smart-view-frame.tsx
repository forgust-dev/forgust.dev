'use client';
import { useEffect, useRef, useState } from 'react';

/** Under this width the map keeps its own size and scrolls by touch, as `assay view` does on a phone. */
const FIT_FROM = 900;

type Size = { width: number; height: number; scale: number };

/**
 * The page `assay view` writes, shown whole: drawn at the width its map needs, tall enough for all of
 * it, then scaled down to the room there is, so that nothing scrolls. `scripts/gen-smart-view.sh`
 * checks the page has what is measured here, and writes the map's smallest scale on its `<html>`.
 */
export function SmartViewFrame({ src, title }: { src: string; title: string }) {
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
      const room = box.clientWidth;
      let next: Size | null = null;
      if (doc && canvas && room >= FIT_FROM) {
        const minScale = Number(doc.documentElement.dataset.minScale) || 1;
        const width = Math.max(room, Math.ceil(Number.parseFloat(canvas.style.width || '0') * minScale) + 16);
        const parts = ['stage', 'loose', 'notes'].map((id) => doc.getElementById(id)?.offsetHeight ?? 0);
        const height = (doc.querySelector('header')?.offsetHeight ?? 0) + parts.reduce((a, b) => a + b, 0) + 40;
        next = { width, height, scale: room / width };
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
        // a block chosen or closed changes the map's scale, and so its height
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

    return () => {
      iframe.removeEventListener('load', ready);
      listening?.removeEventListener('click', onClick);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={wrapper} className="overflow-hidden" style={size ? { height: size.height * size.scale } : undefined}>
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
  );
}
