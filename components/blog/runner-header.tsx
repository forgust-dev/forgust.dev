import Image from 'next/image';
import { cn } from '@/lib/cn';

/** A part of a job on a slot, in hundredths of the slot's width: what comes before its steps, its steps, what comes after. */
type Part = [kind: 'before' | 'steps' | 'after' | 'free', width: number, label?: string];

/** Eight slots and the jobs on them: an example. */
const slots: Part[][] = [
  [
    ['before', 5],
    ['steps', 30, 'lint'],
    ['after', 5],
    ['before', 4],
    ['steps', 56, 'build'],
  ],
  [
    ['before', 7],
    ['steps', 48, 'test 1/4'],
    ['after', 6],
    ['free', 8],
    ['before', 4],
    ['steps', 27, 'docs'],
  ],
  [
    ['before', 7],
    ['steps', 41, 'test 2/4'],
    ['after', 6],
    ['before', 4],
    ['steps', 42, 'e2e'],
  ],
  [
    ['before', 7],
    ['steps', 54, 'test 3/4'],
    ['after', 6],
    ['free', 33],
  ],
  [
    ['free', 9],
    ['before', 7],
    ['steps', 38, 'test 4/4'],
    ['after', 6],
    ['before', 4],
    ['steps', 36, 'image'],
  ],
  [
    ['before', 4],
    ['steps', 22, 'fmt'],
    ['after', 4],
    ['free', 6],
    ['before', 5],
    ['steps', 59, 'coverage'],
  ],
  [
    ['before', 5],
    ['steps', 63, 'clippy'],
    ['after', 5],
    ['before', 4],
    ['steps', 23, 'sbom'],
  ],
  [
    ['free', 14],
    ['before', 5],
    ['steps', 46, 'audit'],
    ['after', 5],
    ['free', 30],
  ],
];

const tone = {
  before: 'bg-brand/30',
  steps: 'bg-brand text-white',
  after: 'border border-dashed border-brand/50',
  free: '',
};

/**
 * The header of "Inside the Forgust runner": the slots of a runner, full of jobs, and the one line that ties
 * them to Forgust. Tilted like the other covers. Still: nothing moves.
 */
export function RunnerSlotsHeader({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        '@container relative overflow-hidden bg-brand-soft [background-image:radial-gradient(circle_at_85%_15%,color-mix(in_oklab,var(--color-brand)_30%,transparent),transparent_55%)]',
        className,
      )}
    >
      <div className="absolute -inset-x-8 -inset-y-4 flex rotate-[-6deg] items-center py-2 pr-14 pl-4 @4xl:pr-24">
        {/* the runner */}
        <div className="min-w-0 flex-1 rounded-xl border border-brand/20 bg-fd-background/50 p-3 @4xl:p-4">
          <div className="space-y-1 @4xl:space-y-1.5">
            {slots.map((parts, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: slots in their order
              <div key={i} className="flex items-center gap-2">
                <span className="w-3 shrink-0 text-right font-mono text-[9px] text-brand-ink/45">{i + 1}</span>
                <span className="flex h-3.5 min-w-0 flex-1 gap-0.5 rounded-sm bg-brand/5 @4xl:h-4">
                  {parts.map(([kind, width, label], j) => (
                    <span
                      // biome-ignore lint/suspicious/noArrayIndexKey: parts in their order
                      key={j}
                      className={cn(
                        'flex min-w-0 items-center overflow-hidden rounded-sm px-1 font-mono text-[9px] leading-none whitespace-nowrap',
                        kind !== 'steps' && 'px-0',
                        tone[kind],
                      )}
                      style={{ flex: `${width} 1 0` }}
                    >
                      {label}
                    </span>
                  ))}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* the connection */}
        <span className="relative h-0.5 w-10 shrink-0 bg-brand @lg:w-20 @4xl:w-36">
          <span className="absolute top-1/2 left-0 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand" />
          <span className="absolute top-1/2 right-0 size-2.5 translate-x-1/2 -translate-y-1/2 rounded-full bg-brand" />
        </span>

        {/* Forgust */}
        <span className="flex size-20 shrink-0 items-center justify-center rounded-2xl border border-brand/30 bg-fd-background shadow-sm @4xl:size-32">
          <Image src="/logo-light.png" alt="" width={80} height={80} className="size-12 dark:hidden @4xl:size-20" />
          <Image
            src="/logo-dark.png"
            alt=""
            width={80}
            height={80}
            className="hidden size-12 dark:block @4xl:size-20"
          />
        </span>
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-fd-background/30 to-transparent" />
    </div>
  );
}
