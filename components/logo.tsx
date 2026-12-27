import Image from 'next/image';
import { cn } from '@/lib/cn';
import smallWidths from '@/lib/screenshot-widths.json';

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <Image src="/logo-light-84.webp" alt="" width={28} height={28} className="size-7 dark:hidden" priority />
      <Image src="/logo-dark-84.webp" alt="" width={28} height={28} className="hidden size-7 dark:block" priority />
      <span className="font-display text-[1.05rem] font-bold tracking-tight">Forgust</span>
    </span>
  );
}

/** The size of a screenshot, 1440×900 at 1.5×. */
const WIDTH = 2160;
const HEIGHT = 1350;

/** A screenshot of the app, swapped for the dark one in dark mode. */
export function Screenshot({ name, alt, className }: { name: string; alt: string; className?: string }) {
  return (
    <>
      <Shot file={`${name}-light`} alt={alt} className={cn('dark:hidden', className)} />
      <Shot file={`${name}-dark`} alt={alt} className={cn('hidden dark:block', className)} />
    </>
  );
}

/**
 * One file of it, in the width it is shown at: the smaller ones are written after the build
 * (scripts/small-screenshots.mjs), so `next dev` has the full one only. Lazy, so that the one of the
 * other theme is not loaded, and so that `auto` can take the width from the layout.
 */
function Shot({ file, alt, className }: { file: string; alt: string; className: string }) {
  const full = `/screenshots/${file}.webp`;
  const small = smallWidths.map((width) => `/screenshots/${width}/${file}.webp ${width}w`);
  return (
    // biome-ignore lint/performance/noImgElement: next/image writes no srcset in a static export
    <img
      loading="lazy"
      decoding="async"
      sizes="auto, 100vw"
      srcSet={process.env.NODE_ENV === 'production' ? [...small, `${full} ${WIDTH}w`].join(', ') : undefined}
      src={full}
      alt={alt}
      width={WIDTH}
      height={HEIGHT}
      className={className}
    />
  );
}
