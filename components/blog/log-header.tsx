import { frames, MiB } from '@/components/blog/example-log';
import { cn } from '@/lib/cn';

/** A few lines of a build log in GitLab Runner's format: a timestamp, a stream, the text. */
const lines = [
  '20:41:07.312Z 00O    Compiling serde v1.0.228',
  '20:41:07.348Z 00O    Compiling tokio v1.48.0',
  '20:41:07.391Z 00O    Compiling zstd-sys v2.0.16',
  '20:41:07.455Z 00O    Compiling sqlx-core v0.8.6',
  '20:41:07.502Z 00O    Compiling tantivy v0.25.0',
  '20:41:07.588Z 00O    Compiling forgust-db v0.11.0',
  '20:41:07.613Z 00O    Compiling axum v0.8.7',
  '20:41:07.671Z 00O    Compiling forgust-ci-config v0.11.0',
  '20:41:07.729Z 00O    Compiling forgust-storage v0.11.0',
  '20:41:07.802Z 00O    Compiling forgust-server v0.11.0',
  '20:41:08.114Z 00O     Finished `release` profile',
  '20:41:08.120Z 00O $ cargo test --workspace',
];

/**
 * The header of "Job logs 13.8× smaller": a build log, and the zstd frames the post's example log is
 * stored in, each a short block in the track of the log it holds, the table of their sizes at the end.
 * Tilted like the trigram covers. Still: nothing moves.
 */
export function LogFramesHeader({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        '@container relative overflow-hidden bg-brand-soft [background-image:radial-gradient(circle_at_85%_15%,color-mix(in_oklab,var(--color-brand)_30%,transparent),transparent_55%)]',
        className,
      )}
    >
      <div className="absolute -inset-8 flex rotate-[-6deg] items-center gap-4 p-4 sm:gap-8">
        {/* the log */}
        <div className="relative h-full min-w-0 flex-[3] overflow-hidden rounded-xl border border-brand/15 bg-fd-background/40">
          <div className="space-y-1.5 px-4 py-3 font-mono text-[10px] whitespace-nowrap sm:text-xs">
            {lines.map((line, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a line may repeat
              <p key={i} className="text-brand-ink/45">
                <span className="text-brand-ink/25">{line.slice(0, 18)}</span>
                {line.slice(18)}
              </p>
            ))}
          </div>
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-brand-soft/80" />
        </div>

        {/* the frames: each 1 MiB of log becomes a short block, then the seek table */}
        <div className="flex h-full flex-[2] flex-col justify-center gap-2 py-6">
          {frames.map((frame, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: frames in their order
            <div key={i} className="flex items-center gap-2">
              <span className="w-10 shrink-0 text-right font-mono text-[10px] text-brand-ink/45 sm:text-[11px]">
                f{i + 1}
              </span>
              <span className="relative h-4 flex-1 sm:h-5">
                <span
                  className="absolute inset-y-0 left-0 rounded-md bg-brand/15"
                  style={{ width: `${(frame.len / MiB) * 100}%` }}
                />
                <span
                  className="absolute inset-y-0 left-0 rounded-md bg-brand"
                  style={{ width: `${(frame.compressed / MiB) * 100}%` }}
                />
              </span>
            </div>
          ))}
          <div className="flex items-center gap-2">
            <span className="w-10 shrink-0 text-right font-mono text-[10px] text-brand-ink/45 sm:text-[11px]">
              seek
            </span>
            <span className="flex h-4 w-[22%] items-center justify-center rounded-md border border-dashed border-brand/60 font-mono text-[9px] text-brand-ink/70 sm:h-5">
              table
            </span>
          </div>
        </div>

        {/* sized by the header, not the window: whole on a card too */}
        <p className="hidden shrink-0 pr-6 font-display text-5xl font-bold tracking-tight text-brand @lg:block @4xl:text-7xl">
          13.8×
        </p>
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-fd-background/30 to-transparent" />
    </div>
  );
}
