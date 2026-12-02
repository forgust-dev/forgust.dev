import { cn } from '@/lib/cn';

/** An author's picture: their GitHub avatar, loaded by the browser (the site is static). */
export function Avatar({ handle, className }: { handle: string; className?: string }) {
  return (
    // biome-ignore lint/performance/noImgElement: a static export has no image optimisation
    <img
      src={`https://github.com/${handle}.png?size=80`}
      alt=""
      width={40}
      height={40}
      loading="lazy"
      className={cn('rounded-full bg-fd-muted ring-2 ring-fd-card', className)}
    />
  );
}

/** "a", "a & b", "a, b & c". */
export function authorNames(handles: string[]): string {
  return handles.length < 2 ? (handles[0] ?? '') : `${handles.slice(0, -1).join(', ')} & ${handles.at(-1)}`;
}

/** The pictures of the authors, overlapping, then their names: for a card, which is a link already. */
export function AuthorLine({ handles }: { handles: string[] }) {
  return (
    <span className="flex items-center gap-2">
      <span className="flex -space-x-2">
        {handles.map((handle) => (
          <Avatar key={handle} handle={handle} className="size-7" />
        ))}
      </span>
      <span className="text-sm font-medium">{authorNames(handles)}</span>
    </span>
  );
}

/** Each author with their picture, linking to their GitHub profile. */
export function AuthorList({ handles }: { handles: string[] }) {
  return (
    <ul className="space-y-3">
      {handles.map((handle) => (
        <li key={handle}>
          <a
            href={`https://github.com/${handle}`}
            className="group flex items-center gap-3"
            rel="noopener"
            target="_blank"
          >
            <Avatar handle={handle} className="size-9" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold group-hover:text-brand-ink">{handle}</span>
              <span className="block text-xs text-fd-muted-foreground">@{handle} on GitHub</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
