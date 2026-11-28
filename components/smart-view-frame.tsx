'use client';
import { useEffect, useRef, useState } from 'react';

/** Under this width the map keeps its own size and scrolls by touch, as `assay view` does on a phone. */
const FIT_FROM = 900;
/** The smallest `assay view` scales its map to: the room it needs is its full width times this. */
const MAP_MIN_SCALE = 0.72;

const hideScrollbars =
  '#board, aside { scrollbar-width: none; } #board::-webkit-scrollbar, aside::-webkit-scrollbar { display: none; }';

/**
 * The page `assay view` writes, shown whole: drawn at the width its map needs, tall enough for all of
 * it, then scaled down to the room there is, so that nothing scrolls. Its scrollbars are hidden for
 * what is left to scroll (a block's details opened, a phone).
 */
export function SmartViewFrame({ src, title }: { src: string; title: string }) {
  const wrapper = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [size, setSize] = useState<{ width: number; height: number; scale: number } | null>(null);

  useEffect(() => {
    const iframe = frame.current;
    const box = wrapper.current;
    if (!iframe || !box) return;

    const measure = () => {
      const doc = iframe.contentDocument;
      const canvas = doc?.getElementById('canvas');
      const room = box.clientWidth;
      if (!doc || !canvas || room < FIT_FROM) return setSize(null);

      const width = Math.max(room, Math.ceil(Number.parseFloat(canvas.style.width || '0') * MAP_MIN_SCALE) + 16);
      const parts = ['stage', 'loose', 'notes'].map((id) => doc.getElementById(id)?.offsetHeight ?? 0);
      const height = (doc.querySelector('header')?.offsetHeight ?? 0) + parts.reduce((a, b) => a + b, 0) + 40;
      setSize({ width, height, scale: room / width });
    };
    const onClick = () => requestAnimationFrame(measure);
    let listening: Document | null = null;
    const ready = () => {
      const doc = iframe.contentDocument;
      if (!doc?.getElementById('canvas')) return;
      if (!doc.getElementById('embed-style')) {
        const style = doc.createElement('style');
        style.id = 'embed-style';
        style.textContent = hideScrollbars;
        doc.head.appendChild(style);
      }
      // a block chosen or closed changes the map's scale, and so its height
      if (listening !== doc) {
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
