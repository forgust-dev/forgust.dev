import { apiGroups, groupOfTag } from './api-catalog';
import { apiExampleServer } from './shared';

const apiPrefix = '/api/v1';
const methods = new Set(['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace', 'query']);

type Operation = { summary?: string; description?: string; tags?: string[]; [key: string]: unknown };
type ApiDocument = { servers?: unknown[]; paths: Record<string, Record<string, Operation>> };

/** `GET /projects/{id}`: an operation in `lib/api-catalog.ts`, its route without `/api/v1`. */
export function operationKey(method: string, path: string) {
  return `${method.toUpperCase()} ${path.startsWith(apiPrefix) ? path.slice(apiPrefix.length) : path}`;
}

const catalog = new Map(
  apiGroups.flatMap((group) => Object.entries(group.operations).map(([key, title]) => [key, { group, title }])),
);

/** Where an operation missing from the catalog goes: administration, or the group of its tag. */
function fallbackGroup(path: string, tags: string[] = []) {
  if (path.startsWith(`${apiPrefix}/admin/`)) return 'admin';
  const [tag = 'other'] = tags;

  return groupOfTag[tag] ?? tag;
}

/**
 * What the pages need and `forgust openapi` does not write: a server for the examples, and the
 * groups and titles of `lib/api-catalog.ts`. Summaries are whole sentences (the first paragraph of
 * a doc comment), so they become the description and the catalog's title is the summary.
 */
export function prepareApiDocument<T extends ApiDocument>(document: T) {
  const paths = Object.fromEntries(
    Object.entries(document.paths).map(([path, item]) => [
      path,
      Object.fromEntries(
        Object.entries(item).map(([method, operation]) => {
          if (!methods.has(method)) return [method, operation];
          const key = operationKey(method, path);
          const entry = catalog.get(key);

          return [
            method,
            {
              ...operation,
              summary: entry?.title ?? key.slice(key.indexOf(' ') + 1),
              description: [operation.summary, operation.description].filter(Boolean).join('\n\n') || undefined,
              tags: [entry?.group.name ?? fallbackGroup(path, operation.tags)],
            },
          ];
        }),
      ),
    ]),
  );

  return {
    ...document,
    servers: document.servers ?? [{ url: apiExampleServer }],
    tags: apiGroups.map((group) => ({
      name: group.name,
      'x-displayName': group.title,
      description: group.description,
    })),
    paths,
  };
}
