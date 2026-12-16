'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { type DemoBlock, type DemoLink, demoBlocks, demoLinks, kinds } from '@/components/blog/demo-repo';
import { cn } from '@/lib/cn';

// The layout of `assay view` (crates/forgust-assay/src/view.html), for the test repository: a column per
// layer there, a row here. Forgust's own Smart View page lays the map out with ELK instead.
const linked = new Set(demoLinks.flatMap((l) => [l.from, l.to]));
const graph = demoBlocks.filter((b) => linked.has(b.id)).map((b) => b.id);
/** The blocks no link reaches, shown apart. */
const loose = demoBlocks.filter((b) => !linked.has(b.id));
const ins = new Map(graph.map((id) => [id, demoLinks.filter((l) => l.to === id)]));
const outs = new Map(graph.map((id) => [id, demoLinks.filter((l) => l.from === id)]));
const linksTo = (id: string) => ins.get(id) ?? [];
const linksFrom = (id: string) => outs.get(id) ?? [];

// each block one layer below the furthest block needing it
const layer = new Map<string, number>();
const visiting = new Set<string>();
function layerOf(id: string): number {
  const known = layer.get(id);
  if (known !== undefined) return known;
  visiting.add(id);
  let l = 0;
  for (const link of linksTo(id)) if (!visiting.has(link.from)) l = Math.max(l, layerOf(link.from) + 1);
  visiting.delete(id);
  layer.set(id, l);
  return l;
}
for (const id of graph) layerOf(id);
// a block nothing needs sits just before what it needs
for (const id of graph) {
  if (linksTo(id).length || !linksFrom(id).length) continue;
  layer.set(id, Math.max(0, Math.min(...linksFrom(id).map((l) => layer.get(l.to) ?? 0)) - 1));
}
// layers left empty close up
const used = [...new Set(layer.values())].sort((a, b) => a - b);
const rows: string[][] = used.map(() => []);
for (const id of graph) rows[used.indexOf(layer.get(id) ?? 0)].push(id);
// each row ordered by where its neighbours are, a few sweeps each way
const slot = new Map<string, number>();
const settle = () => {
  for (const row of rows) for (const [i, id] of row.entries()) slot.set(id, i - (row.length - 1) / 2);
};
settle();
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
function order(row: string[], key: (id: string) => number | null) {
  const at = new Map(row.map((id) => [id, key(id) ?? slot.get(id) ?? 0]));
  row.sort((a, b) => (at.get(a) ?? 0) - (at.get(b) ?? 0));
  settle();
}
for (let pass = 0; pass < 4; pass++) {
  for (let r = 1; r < rows.length; r++) {
    order(rows[r], (id) => mean(linksTo(id).map((l) => slot.get(l.from) ?? 0)));
  }
  for (let r = rows.length - 2; r >= 0; r--) {
    order(rows[r], (id) => mean(linksFrom(id).map((l) => slot.get(l.to) ?? 0)));
  }
}
const byId = new Map(demoBlocks.map((b) => [b.id, b]));

/** Steps: a row each, the blocks apart, then the links. */
const LINKS_STEP = rows.length + 1;

type Edge = DemoLink & { d: string; label: { x: number; y: number } };

function Card({
  block,
  className = 'w-[9.5rem]',
  ref,
}: {
  block: DemoBlock;
  className?: string;
  ref?: (el: HTMLDivElement | null) => void;
}) {
  const kind = kinds[block.kind];

  return (
    <div
      ref={ref}
      className={cn('min-w-0 shrink rounded-lg border border-fd-border bg-fd-card px-2.5 py-2 shadow-sm', className)}
    >
      <span className="flex items-center gap-1.5 truncate text-[10px] text-fd-muted-foreground">
        <span className="size-2 shrink-0 rounded-full" style={{ background: kind.color }} />
        <span className="truncate">
          {kind.name}
          {block.role && ` · ${block.role}`}
        </span>
      </span>
      <span className="mt-0.5 block truncate text-sm font-semibold">{block.title}</span>
      <span className="block truncate font-mono text-[10px] text-fd-muted-foreground">{block.place}</span>
    </div>
  );
}

/**
 * The map of the test repository drawn as `assay view` draws it, top to bottom rather than left to right: a
 * row appears after another, then the blocks apart, then the links. It plays once it is scrolled to, then waits
 * to be replayed; for who asked for less motion, or without scripts, it is simply drawn.
 */
export function MapLayout({ interval = 420 }: { interval?: number }) {
  // `null`: not animated, all drawn
  const [step, setStep] = useState<number | null>(null);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const ref = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const cards = useRef(new Map<string, HTMLDivElement>());
  const redraw = useRef<() => void>(undefined);

  // the links, from the bottom of a block to the top of the one it needs, drawn again at each width
  useLayoutEffect(() => {
    const box = canvas.current;
    if (!box) return;
    const draw = () => {
      const origin = box.getBoundingClientRect();
      const at = (id: string) => cards.current.get(id)?.getBoundingClientRect();
      const drawn: Edge[] = [];
      for (const link of demoLinks) {
        const from = at(link.from);
        const to = at(link.to);
        if (!from || !to) continue;
        const x1 = from.left + from.width / 2 - origin.left;
        const y1 = from.bottom - origin.top;
        const x2 = to.left + to.width / 2 - origin.left;
        const y2 = to.top - origin.top - 3;
        const bend = (y2 - y1) / 2;
        drawn.push({
          ...link,
          d: `M${x1},${y1} C${x1},${y1 + bend} ${x2},${y2 - bend} ${x2},${y2}`,
          label: { x: x1 + (x2 - x1) * 0.35, y: y1 + (y2 - y1) * 0.42 },
        });
      }
      setEdges(drawn);
      setSize({ width: origin.width, height: origin.height });
    };
    redraw.current = draw;
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(box);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setStep(0);
      },
      // well inside the window, so the start is seen
      { rootMargin: '0px 0px -25% 0px' },
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  // a row after the other, then the links: drawn from where the blocks have come to rest (a font that came
  // late may have moved them while they rose)
  useEffect(() => {
    if (step === LINKS_STEP) redraw.current?.();
    if (step === null || step >= LINKS_STEP) return;
    const timer = setTimeout(() => setStep(step + 1), step === 0 ? 400 : interval);

    return () => clearTimeout(timer);
  }, [step, interval]);

  const shown = (at: number) => step === null || step > at;
  const rise = (visible: boolean) =>
    cn('transition-[opacity,translate] duration-500 ease-out', visible ? 'opacity-100' : 'translate-y-2 opacity-0');

  return (
    <figure ref={ref} className="not-prose my-10 overflow-hidden rounded-xl border border-fd-border bg-fd-card">
      <div className="p-5 sm:p-6">
        <div ref={canvas} className="relative">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-visible text-fd-muted-foreground"
            width={size.width}
            height={size.height}
          >
            <defs>
              <marker
                id="map-layout-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M0,1 L9,5 L0,9 z" fill="currentColor" />
              </marker>
            </defs>
            {edges.map((edge) => {
              const solid = !edge.inferred && edge.kind !== 'holds';
              const drawn = shown(LINKS_STEP - 1);

              return (
                <path
                  key={`${edge.from}-${edge.to}`}
                  d={edge.d}
                  // a solid line is drawn from its start: its length counts as 1. The others, as the
                  // Smart View dashes them, fade in
                  pathLength={solid ? 1 : undefined}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={0.6}
                  strokeWidth={1.5}
                  strokeLinecap={edge.kind === 'holds' ? 'round' : undefined}
                  markerEnd={edge.kind === 'holds' ? undefined : 'url(#map-layout-arrow)'}
                  className="transition-[opacity,stroke-dashoffset] duration-700 ease-out"
                  style={{
                    strokeDasharray: solid ? 1 : edge.inferred ? '6 5' : '1.5 4',
                    strokeDashoffset: solid && !drawn ? 1 : 0,
                    opacity: drawn ? 1 : 0,
                  }}
                />
              );
            })}
          </svg>
          {edges.map((edge) => (
            <span
              key={`${edge.from}-${edge.to}`}
              aria-hidden
              // on a phone, the blocks are too close for the names of their links
              className={cn(
                'pointer-events-none absolute hidden -translate-x-1/2 -translate-y-1/2 rounded bg-fd-card px-1 font-mono text-[9px] text-fd-muted-foreground transition-opacity duration-500 sm:block',
                shown(LINKS_STEP - 1) ? 'opacity-100 delay-500' : 'opacity-0',
              )}
              style={{ left: edge.label.x, top: edge.label.y }}
            >
              {edge.kind.replace('_', ' ')}
            </span>
          ))}

          <ol className="relative space-y-9">
            {rows.map((row, r) => (
              <li key={row.join()} className={cn('flex justify-center gap-2 sm:gap-4', rise(shown(r)))}>
                {row.map((id) => {
                  const block = byId.get(id);

                  return (
                    block && (
                      <Card
                        key={id}
                        block={block}
                        ref={(el) => {
                          if (el) cards.current.set(id, el);
                          else cards.current.delete(id);
                        }}
                      />
                    )
                  );
                })}
              </li>
            ))}
          </ol>
        </div>

        <div className={cn('mt-8 border-t border-dashed border-fd-border pt-4', rise(shown(rows.length)))}>
          <p className="mb-2 font-mono text-[10px] tracking-wider text-fd-muted-foreground uppercase">
            Linked to nothing
          </p>
          <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-4">
            {loose.map((block) => (
              <Card key={block.id} block={block} className="sm:w-[9.5rem]" />
            ))}
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => setStep(0)}
            className={cn(
              'rounded-full border border-fd-border px-3 py-1 text-xs font-medium text-fd-muted-foreground transition-colors hover:border-brand/50 hover:text-fd-foreground',
              step !== LINKS_STEP && 'invisible',
            )}
          >
            Replay
          </button>
        </div>
      </div>
      <figcaption className="border-t border-fd-border bg-fd-muted/50 px-5 py-3 text-xs text-fd-muted-foreground">
        The map of the test repository, laid out as <code>assay view</code> lays it out, top to bottom here: a block one
        row below the furthest block that needs it, a block nothing needs just above what it needs, then each row
        ordered by where its neighbours are. Dashed, a guess; dotted, a schema part of its crate.
      </figcaption>
    </figure>
  );
}
