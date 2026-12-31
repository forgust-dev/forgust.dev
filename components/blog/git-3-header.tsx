import { cn } from '@/lib/cn';

/** The id of the same file, `hello`, in a SHA-1 and in a SHA-256 repository. */
const ids = [
  'ce013625030ba8dba906f756967f9e9ca394464a',
  '2cf8d83d9ee29543b34a87727421fdecb7e3f3a183d337639025de576db9ebb4',
];

/** The last releases of Git 2 on their line, `x` in the drawing's units. */
const releases = [
  { x: 90, name: '2.54' },
  { x: 220, name: '2.55' },
  { x: 350, name: '2.56' },
  { x: 560, name: '2.98' },
];

/**
 * The header of "The road to Git 3.0": the releases of Git as commits on a branch, the numbers it skipped, and
 * the fork where 2.99 goes on as it was and 3.0 leaves. Tilted like the other covers. Still: nothing moves.
 */
export function Git3Header({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'relative overflow-hidden bg-brand-soft [background-image:radial-gradient(circle_at_85%_15%,color-mix(in_oklab,var(--color-brand)_30%,transparent),transparent_55%)]',
        className,
      )}
    >
      <svg
        role="presentation"
        viewBox="0 0 1000 420"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
      >
        <g transform="rotate(-6 500 210)">
          {/* ids: 40 characters, then 64 */}
          <g className="fill-brand-ink font-mono" fontSize="17" opacity="0.16">
            {Array.from({ length: 19 }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines of a fixed field
              <text key={i} x={-30 + (i % 3) * 14} y={-30 + i * 27}>
                {`${ids[i % 2]}  ${ids[(i + 1) % 2]}`}
              </text>
            ))}
          </g>

          <g fill="none" strokeWidth="7" strokeLinecap="round" className="stroke-brand">
            <path d="M-60 222H350" />
            <path d="M350 222H560" strokeDasharray="1 17" />
            <path d="M560 222H630C700 222 690 262 760 262H1080" opacity="0.45" />
            <path d="M560 222H620C700 222 690 172 770 172H1080" />
          </g>

          {releases.map(({ x, name }) => (
            <g key={name}>
              <circle cx={x} cy="222" r="12" strokeWidth="6" className="fill-fd-background stroke-brand" />
              <text x={x} y="262" textAnchor="middle" fontSize="23" className="fill-brand-ink font-mono font-semibold">
                {name}
              </text>
            </g>
          ))}

          <circle cx="790" cy="262" r="12" strokeWidth="6" className="fill-fd-background stroke-brand" />
          <text x="790" y="302" textAnchor="middle" fontSize="23" className="fill-brand-ink font-mono font-semibold">
            2.99
          </text>

          <rect x="750" y="138" width="116" height="68" rx="18" className="fill-brand" />
          <text x="808" y="187" textAnchor="middle" fontSize="42" className="fill-white font-display font-bold">
            3.0
          </text>
        </g>
      </svg>
      <div className="absolute inset-0 bg-gradient-to-t from-fd-background/30 to-transparent" />
    </div>
  );
}
