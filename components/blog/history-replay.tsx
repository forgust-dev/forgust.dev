'use client';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { kinds } from '@/components/blog/demo-repo';
import { cn } from '@/lib/cn';

// The history assay's tests write and read (crates/forgust-assay/tests/history.rs): a workspace and its
// image, a web app added then reverted, a crate renamed, a tool rewritten in Rust, a branch of two commits
// merged, and commits that cannot change the map.

/** Every block the history had, each in one place: a row per layer, as the map draws them. */
type Place = 'image' | 'api' | 'worker' | 'core' | 'web' | 'tool';
type Kind = 'rust' | 'node' | 'docker';
const rows: Place[][] = [['image'], ['api', 'worker'], ['core']];
const loose: Place[] = ['web', 'tool'];
const folders: Record<Place, string> = {
  image: 'Dockerfile',
  api: 'crates/api',
  worker: 'crates/worker',
  core: 'crates/core',
  web: 'web',
  tool: 'tools/tool',
};
const links = [
  { key: 'image-api', from: 'image', to: 'api', kind: 'builds' },
  { key: 'api-core', from: 'api', to: 'core', kind: 'uses' },
  { key: 'worker-core', from: 'worker', to: 'core', kind: 'uses' },
] as const;
type LinkKey = (typeof links)[number]['key'];

type Shown = { title: string; kind: Kind };
type MapState = { blocks: Partial<Record<Place, Shown>>; links: LinkKey[] };

const first: MapState = {
  blocks: {
    image: { title: 'image', kind: 'docker' },
    api: { title: 'api', kind: 'rust' },
    core: { title: 'core', kind: 'rust' },
  },
  links: ['image-api', 'api-core'],
};
const withWeb: MapState = { ...first, blocks: { ...first.blocks, web: { title: 'web', kind: 'node' } } };
const withTool: MapState = { ...withWeb, blocks: { ...withWeb.blocks, tool: { title: 'tool', kind: 'node' } } };
const renamed: MapState = { ...withTool, blocks: { ...withTool.blocks, core: { title: 'base', kind: 'rust' } } };
const rewritten: MapState = { ...renamed, blocks: { ...renamed.blocks, tool: { title: 'tool', kind: 'rust' } } };
const merged: MapState = {
  blocks: { ...rewritten.blocks, worker: { title: 'worker', kind: 'rust' } },
  links: [...rewritten.links, 'worker-core'],
};
const { web: _web, ...withoutWeb } = merged.blocks;
const reverted: MapState = { ...merged, blocks: withoutWeb };

type Mark = 'added' | 'removed' | 'changed' | 'gone';
type Step = {
  title: string;
  author?: 'Ada' | 'Bob';
  /** What assay makes of it. */
  read: 'chapter' | 'skipped' | 'same' | 'merge' | 'folded';
  note?: string;
  /** The chapter, in the Smart View's words. */
  lines?: string[];
  /** A merge's changes, each told by the commit of its branch that made it. */
  told?: { title: string; lines: string[] }[];
  map: MapState;
  marks?: Partial<Record<Place, Mark>>;
  added?: LinkKey[];
  /** Shown longer: more to read. */
  long?: boolean;
};

const steps: Step[] = [
  {
    title: 'an api on a core',
    author: 'Ada',
    read: 'chapter',
    note: 'The first commit: all it maps is new.',
    lines: ['The first map: 3 blocks and 2 links.'],
    map: first,
    marks: { image: 'added', api: 'added', core: 'added' },
    added: ['image-api', 'api-core'],
  },
  {
    title: 'words',
    author: 'Ada',
    read: 'skipped',
    note: 'Not mapped: it changes a source file, which assay does not read, and adds or removes none.',
    map: first,
  },
  {
    title: 'an example',
    author: 'Ada',
    read: 'same',
    note: 'Mapped, as it adds files, but under examples/, which no map holds: the map stays as it was.',
    map: first,
  },
  {
    title: 'a web app',
    author: 'Bob',
    read: 'chapter',
    lines: ['Adds web (npm package)'],
    map: withWeb,
    marks: { web: 'added' },
  },
  {
    title: 'a tool',
    author: 'Ada',
    read: 'chapter',
    lines: ['Adds tool (npm package)'],
    map: withTool,
    marks: { tool: 'added' },
  },
  {
    title: 'rename core to base',
    author: 'Ada',
    read: 'chapter',
    note: 'The same manifest, under another name: renamed, and api still uses it.',
    lines: ['Renames core to base'],
    map: renamed,
    marks: { core: 'changed' },
  },
  {
    title: 'the tool in Rust',
    author: 'Ada',
    read: 'chapter',
    note: 'The same block, of another kind.',
    lines: ['tool: npm package → Rust crate'],
    map: rewritten,
    marks: { tool: 'changed' },
  },
  {
    title: 'a readme',
    author: 'Ada',
    read: 'same',
    note: 'Mapped, as it adds a file: the map stays as it was.',
    map: rewritten,
  },
  {
    title: "Merge branch 'worker'",
    author: 'Ada',
    read: 'merge',
    note: 'It brings a block and a link, each told by the commit of the branch that made it, at the time of the merge.',
    told: [
      { title: 'a worker · Bob', lines: ['Adds worker (Rust crate)'] },
      { title: 'the worker uses base · Bob', lines: ['worker now uses base'] },
    ],
    map: merged,
    marks: { worker: 'added' },
    added: ['worker-core'],
    long: true,
  },
  {
    title: 'Revert "a web app"',
    author: 'Bob',
    read: 'chapter',
    lines: ['Removes web (npm package)'],
    map: merged,
    marks: { web: 'removed' },
  },
  {
    title: 'In the Smart View',
    read: 'folded',
    note: 'A revert and what it undid are left out: the web app came and went, and tells nothing of the map. Six chapters remain, by Ada and Bob.',
    map: reverted,
    marks: { web: 'gone' },
    long: true,
  },
];
const FOLDED = steps.length - 1;
/** The commits folded away at the end: the web app and its revert. */
const folded = new Set([3, 9]);

/** The commits on a line, the branch above it: where each is, and which step tells it. */
const rail: { at: number; lane: 0 | 1; step: number; changes?: number; title: string }[] = [
  { at: 0, lane: 0, step: 0, changes: 5, title: 'an api on a core' },
  { at: 1, lane: 0, step: 1, title: 'words' },
  { at: 2, lane: 0, step: 2, title: 'an example' },
  { at: 3, lane: 0, step: 3, changes: 1, title: 'a web app' },
  { at: 4, lane: 0, step: 4, changes: 1, title: 'a tool' },
  { at: 5, lane: 0, step: 5, changes: 1, title: 'rename core to base' },
  { at: 6, lane: 0, step: 6, changes: 1, title: 'the tool in Rust' },
  { at: 6.65, lane: 1, step: 8, changes: 1, title: 'a worker' },
  { at: 7.35, lane: 1, step: 8, changes: 1, title: 'the worker uses base' },
  { at: 7, lane: 0, step: 7, title: 'a readme' },
  { at: 8, lane: 0, step: 8, title: "Merge branch 'worker'" },
  { at: 9, lane: 0, step: 9, changes: 1, title: 'Revert "a web app"' },
];
const x = (at: number) => 4 + (at * 92) / 9;
const LANE_Y = [28, 10];

const readNames: Record<Step['read'], string> = {
  chapter: 'a chapter',
  skipped: 'not mapped',
  same: 'mapped, no change',
  merge: 'a merge',
  folded: 'the Smart View',
};

type Edge = { key: LinkKey; kind: string; d: string; label: { x: number; y: number } };

function Card({
  place,
  shown,
  mark,
  ref,
}: {
  place: Place;
  shown?: Shown;
  mark?: Mark;
  ref?: (el: HTMLDivElement | null) => void;
}) {
  const kind = shown ? kinds[shown.kind] : undefined;

  return (
    <div
      ref={ref}
      className={cn(
        'w-[8.5rem] min-w-0 shrink rounded-lg border bg-fd-card px-2.5 py-2 shadow-sm transition-[opacity,box-shadow,border-color,background-color] duration-500',
        !shown && !mark && 'opacity-0',
        mark === 'added' && 'border-brand bg-brand-soft ring-2 ring-brand/40',
        mark === 'changed' && 'border-brand ring-2 ring-brand/40',
        mark === 'removed' && 'border-dashed opacity-50',
        mark === 'gone' && 'border-dashed opacity-35',
        !mark && 'border-fd-border',
      )}
    >
      <span className="flex items-center gap-1.5 truncate text-[10px] text-fd-muted-foreground">
        <span className="size-2 shrink-0 rounded-full" style={{ background: kind?.color }} />
        <span className={cn('truncate', mark === 'changed' && place === 'tool' && 'font-semibold text-brand-ink')}>
          {kind?.name ?? '\u00a0'}
          {mark === 'gone' && ' · left out'}
        </span>
      </span>
      <span
        className={cn(
          'mt-0.5 block truncate text-sm font-semibold',
          mark === 'changed' && place === 'core' && 'text-brand-ink',
          (mark === 'removed' || mark === 'gone') && 'line-through',
        )}
      >
        {shown?.title ?? '\u00a0'}
      </span>
      <span className="block truncate font-mono text-[10px] text-fd-muted-foreground">{folders[place]}</span>
    </div>
  );
}

/**
 * The test repository's history replayed, a commit at a time: what assay makes of each, the map as it was
 * after it, every block in one place, and the chapter in the Smart View's words. It plays once it is scrolled
 * to and stops at the end; its buttons go back and forth. For who asked for less motion, or without scripts,
 * the whole story rests at once.
 */
export function HistoryReplay() {
  // `null`: not played yet, every commit told at once
  const [step, setStep] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const ref = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const cards = useRef(new Map<Place, HTMLDivElement>());

  // the links, from the bottom of a block to the top of the one it needs, drawn again at each width
  useLayoutEffect(() => {
    const box = canvas.current;
    if (!box) return;
    const draw = () => {
      const origin = box.getBoundingClientRect();
      const at = (place: Place) => cards.current.get(place)?.getBoundingClientRect();
      const drawn: Edge[] = [];
      for (const link of links) {
        const from = at(link.from);
        const to = at(link.to);
        if (!from || !to) continue;
        const x1 = from.left + from.width / 2 - origin.left;
        const y1 = from.bottom - origin.top;
        const x2 = to.left + to.width / 2 - origin.left;
        const y2 = to.top - origin.top - 3;
        const bend = (y2 - y1) / 2;
        drawn.push({
          key: link.key,
          kind: link.kind,
          d: `M${x1},${y1} C${x1},${y1 + bend} ${x2},${y2 - bend} ${x2},${y2}`,
          label: { x: x1 + (x2 - x1) * 0.5, y: y1 + (y2 - y1) * 0.5 },
        });
      }
      setEdges(drawn);
      setSize({ width: origin.width, height: origin.height });
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(box);

    return () => observer.disconnect();
  }, []);

  // played once it is in sight, unless less motion was asked for
  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setStep(0);
        setPlaying(true);
      },
      // well inside the window, so the start is seen
      { rootMargin: '0px 0px -25% 0px' },
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  // a step after another while it plays, then it stops at the end
  useEffect(() => {
    if (!playing || step === null) return;
    if (step >= FOLDED) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setStep(step + 1), steps[step].long ? 4000 : 2300);

    return () => clearTimeout(timer);
  }, [playing, step]);

  const go = useCallback((to: number) => {
    setPlaying(false);
    setStep(Math.max(0, Math.min(FOLDED, to)));
  }, []);
  const play = () => {
    if (playing) return setPlaying(false);
    if (step === null || step >= FOLDED) setStep(0);
    setPlaying(true);
  };

  const at = step ?? FOLDED;
  const current = steps[at];
  const map = current.map;
  const marks = current.marks ?? {};
  const added = new Set(current.added ?? []);
  const shownLinks = new Set(map.links);

  return (
    <figure ref={ref} className="not-prose my-10 overflow-hidden rounded-xl border border-fd-border bg-fd-card">
      <div className="space-y-5 p-5 sm:p-6">
        <div className="relative h-10" aria-hidden>
          <svg
            aria-hidden="true"
            className="absolute inset-0 size-full overflow-visible text-fd-border"
            viewBox="0 0 100 40"
            preserveAspectRatio="none"
          >
            <path d={`M${x(0)},28 H${x(9)}`} stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            <path
              d={`M${x(6)},28 C${x(6.3)},28 ${x(6.35)},10 ${x(6.65)},10 H${x(7.35)} C${x(7.65)},10 ${x(7.7)},28 ${x(8)},28`}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {rail.map((r) => {
            const s = steps[r.step];
            const past = step === null || r.step <= at;
            const out = at === FOLDED && folded.has(r.step);
            const big = r.changes === 5;

            return (
              <span
                key={r.title}
                title={r.title}
                className={cn(
                  'absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-[opacity,box-shadow] duration-300',
                  r.changes ? (big ? 'size-3.5 bg-brand' : 'size-2.5 bg-brand') : '',
                  !r.changes && s.read === 'skipped' && 'size-2 border-2 border-fd-muted-foreground/50 bg-fd-card',
                  !r.changes && s.read !== 'skipped' && 'size-2 bg-fd-muted-foreground/60',
                  !past && 'opacity-35',
                  out && 'opacity-25',
                  step !== null && r.step === at && 'ring-2 ring-brand ring-offset-2 ring-offset-fd-card',
                )}
                style={{ left: `${x(r.at)}%`, top: LANE_Y[r.lane] }}
              />
            );
          })}
        </div>

        <div ref={canvas} className="relative">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-visible text-fd-muted-foreground"
            width={size.width}
            height={size.height}
          >
            <defs>
              <marker
                id="history-replay-arrow"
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
            {edges.map((edge) => (
              <path
                key={edge.key}
                d={edge.d}
                fill="none"
                stroke="currentColor"
                strokeWidth={added.has(edge.key) ? 2 : 1.5}
                markerEnd="url(#history-replay-arrow)"
                className={cn(
                  'transition-opacity duration-500',
                  shownLinks.has(edge.key) ? 'opacity-60' : 'opacity-0',
                  added.has(edge.key) && 'text-brand opacity-100',
                )}
              />
            ))}
          </svg>
          {edges.map((edge) => (
            <span
              key={edge.key}
              aria-hidden
              className={cn(
                'pointer-events-none absolute hidden -translate-x-1/2 -translate-y-1/2 rounded bg-fd-card px-1 font-mono text-[9px] text-fd-muted-foreground transition-opacity duration-500 sm:block',
                shownLinks.has(edge.key) ? 'opacity-100' : 'opacity-0',
              )}
              style={{ left: edge.label.x, top: edge.label.y }}
            >
              {edge.kind}
            </span>
          ))}
          <ol className="relative space-y-7">
            {rows.map((row) => (
              <li key={row.join()} className="flex justify-center gap-3 sm:gap-6">
                {row.map((place) => (
                  <Card
                    key={place}
                    place={place}
                    shown={map.blocks[place] ?? (marks[place] ? withWeb.blocks[place] : undefined)}
                    mark={marks[place]}
                    ref={(el) => {
                      if (el) cards.current.set(place, el);
                      else cards.current.delete(place);
                    }}
                  />
                ))}
              </li>
            ))}
          </ol>
        </div>

        <div className="border-t border-dashed border-fd-border pt-4">
          <p className="mb-2 font-mono text-[10px] tracking-wider text-fd-muted-foreground uppercase">
            Linked to nothing
          </p>
          <div className="flex gap-3 sm:gap-6">
            {loose.map((place) => (
              <Card
                key={place}
                place={place}
                shown={map.blocks[place] ?? (marks[place] ? withWeb.blocks[place] : undefined)}
                mark={marks[place]}
              />
            ))}
          </div>
        </div>

        {step === null ? (
          <ol className="space-y-1.5 rounded-lg border border-fd-border bg-fd-background p-3 text-xs">
            {steps.slice(0, FOLDED).map((s, i) => (
              <li key={s.title} className="flex flex-wrap gap-x-2">
                <span
                  className={cn(
                    'font-medium',
                    folded.has(i) && 'text-fd-muted-foreground line-through',
                    s.read === 'skipped' && 'text-fd-muted-foreground',
                  )}
                >
                  {s.title}
                </span>
                <span className="text-fd-muted-foreground">
                  {s.read === 'chapter' && !folded.has(i)
                    ? `· ${s.lines?.join('; ')}`
                    : s.read === 'merge'
                      ? `· told by its branch: ${s.told?.flatMap((t) => t.lines).join('; ')}`
                      : folded.has(i)
                        ? `· left out with ${i === 3 ? 'its revert' : 'what it undid'}`
                        : `· ${readNames[s.read]}`}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <div className="min-h-32 rounded-lg border border-fd-border bg-fd-background p-3" aria-live="polite">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <span
                className={cn(
                  'rounded-full px-2 py-px text-[10px] font-medium',
                  current.read === 'chapter' || current.read === 'folded'
                    ? 'bg-brand text-white'
                    : 'bg-fd-muted text-fd-muted-foreground',
                )}
              >
                {readNames[current.read]}
              </span>
              <span className="font-medium">{current.title}</span>
              {current.author && <span className="text-xs text-fd-muted-foreground">{current.author}</span>}
            </p>
            {current.note && <p className="mt-1.5 text-xs text-fd-muted-foreground">{current.note}</p>}
            {current.lines && (
              <ul className="mt-2 space-y-0.5 text-xs">
                {current.lines.map((line) => (
                  <li key={line} className="font-medium text-brand-ink">
                    {line}
                  </li>
                ))}
              </ul>
            )}
            {current.told && (
              <ul className="mt-2 space-y-1 text-xs">
                {current.told.map((t) => (
                  <li key={t.title} className="flex flex-wrap gap-x-2">
                    <span className="text-fd-muted-foreground">{t.title}</span>
                    <span className="font-medium text-brand-ink">{t.lines.join('; ')}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="The commit before"
            disabled={step === null || step === 0}
            onClick={() => go((step ?? FOLDED) - 1)}
            className="rounded-md border border-fd-border p-1.5 text-fd-muted-foreground transition-colors hover:text-fd-foreground disabled:opacity-40"
          >
            <ChevronLeft className="size-3.5" aria-hidden />
          </button>
          <button
            type="button"
            aria-label={playing ? 'Pause' : 'Play the history'}
            onClick={play}
            className="rounded-md border border-fd-border p-1.5 text-fd-muted-foreground transition-colors hover:text-fd-foreground"
          >
            {playing ? <Pause className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
          </button>
          <button
            type="button"
            aria-label="The commit after"
            disabled={step === FOLDED}
            onClick={() => go((step ?? -1) + 1)}
            className="rounded-md border border-fd-border p-1.5 text-fd-muted-foreground transition-colors hover:text-fd-foreground disabled:opacity-40"
          >
            <ChevronRight className="size-3.5" aria-hidden />
          </button>
          {step !== null && (
            <span className="ml-1 font-mono text-[11px] text-fd-muted-foreground">
              {step + 1} of {steps.length}
            </span>
          )}
        </div>
      </div>
      <figcaption className="border-t border-fd-border bg-fd-muted/50 px-5 py-3 text-xs text-fd-muted-foreground">
        The history assay&apos;s tests write: ten commits on the main line, two on a branch merged. A dot is a commit,
        bigger as it changed more of the map; hollow, one not even mapped; grey, one mapped that changed nothing. Every
        block that ever was keeps one place.
      </figcaption>
    </figure>
  );
}
