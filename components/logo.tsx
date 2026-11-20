import Image from 'next/image';
import { cn } from '@/lib/cn';

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <Image src="/logo-light.png" alt="" width={28} height={28} className="size-7 dark:hidden" priority />
      <Image src="/logo-dark.png" alt="" width={28} height={28} className="hidden size-7 dark:block" priority />
      <span className="font-display text-[1.05rem] font-bold tracking-tight">Forgust</span>
    </span>
  );
}

/** A screenshot of the app, swapped for the dark one in dark mode. */
export function Screenshot({ name, alt, className }: { name: string; alt: string; className?: string }) {
  return (
    <>
      <Image
        src={`/screenshots/${name}-light.webp`}
        alt={alt}
        width={2160}
        height={1350}
        className={cn('dark:hidden', className)}
      />
      <Image
        src={`/screenshots/${name}-dark.webp`}
        alt={alt}
        width={2160}
        height={1350}
        className={cn('hidden dark:block', className)}
      />
    </>
  );
}
