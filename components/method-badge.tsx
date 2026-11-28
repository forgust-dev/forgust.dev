import { cn } from '@/lib/cn';

// the colors of fumadocs-openapi's method labels, in the sidebar and on operation pages
const colors: Record<string, string> = {
  GET: 'text-green-600 dark:text-green-400',
  POST: 'text-blue-600 dark:text-blue-400',
  PUT: 'text-yellow-600 dark:text-yellow-400',
  PATCH: 'text-orange-600 dark:text-orange-400',
  DELETE: 'text-red-600 dark:text-red-400',
};

export function MethodBadge({ method, className }: { method: string; className?: string }) {
  return (
    <span className={cn('font-mono text-xs font-medium', colors[method] ?? 'text-fd-muted-foreground', className)}>
      {method}
    </span>
  );
}
