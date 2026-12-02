import { cn } from '@/lib/cn';

/** Small deterministic hash, so a cover looks the same at every build. */
function hash(text: string): number {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ (char.codePointAt(0) ?? 0), 16777619);
  return h >>> 0;
}

function trigrams(text: string): string[] {
  const chars = [...text.toLowerCase()];
  return chars.slice(0, -2).map((_, i) => chars.slice(i, i + 3).join(''));
}

/**
 * The art of a post: a field of the trigrams of its title, the post's own `cover` tokens lit in the
 * brand colour among them. Drawn from the text, so no image to make for each post.
 */
export function PostCover({
  title,
  tokens = [],
  className,
  cells = 60,
}: {
  title: string;
  tokens?: string[];
  className?: string;
  cells?: number;
}) {
  const filler = trigrams(title).filter((gram) => !gram.includes(' '));
  const seed = hash(title);
  const lit = new Map<number, string>();
  // spread the tokens over the field, away from each other
  // one cell each at most: past that there is no free cell to find
  tokens.slice(0, cells).forEach((token, i) => {
    let at = (seed + i * 7919) % cells;
    while (lit.has(at)) at = (at + 1) % cells;
    lit.set(at, token);
  });

  return (
    <div
      aria-hidden
      className={cn(
        'relative overflow-hidden bg-brand-soft [background-image:radial-gradient(circle_at_85%_15%,color-mix(in_oklab,var(--color-brand)_30%,transparent),transparent_55%)]',
        className,
      )}
    >
      <div className="absolute -inset-4 grid rotate-[-6deg] grid-cols-6 gap-2 p-4 font-mono text-[11px] sm:grid-cols-10 sm:text-xs">
        {Array.from({ length: cells }, (_, i) => {
          const token = lit.get(i);
          const gram = token ?? filler[(seed + i * 31) % Math.max(filler.length, 1)] ?? '···';

          return (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: cells of a fixed field
              key={i}
              className={cn(
                'flex h-8 items-center justify-center rounded-md border',
                token
                  ? 'border-brand bg-brand font-semibold text-white shadow-sm'
                  : 'border-brand/15 bg-fd-background/40 text-brand-ink/45',
              )}
            >
              {gram}
            </span>
          );
        })}
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-fd-background/30 to-transparent" />
    </div>
  );
}
