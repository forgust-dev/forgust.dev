import { upgrade } from '@scalar/openapi-upgrader';
import type { Document } from 'fumadocs-openapi';
import { apiGroups, groupOfTag } from './api-catalog';
import { apiExampleServer } from './shared';

const apiPrefix = '/api/v1';
const methods = new Set(['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace', 'query']);

type Operation = { summary?: string; description?: string; tags?: string[]; [key: string]: unknown };
type ApiDocument = { servers?: unknown[]; paths: Record<string, Record<string, unknown>> };

/** `/projects/{id}`: a route without `/api/v1`, as the catalog and the pages write it. */
export function routeOf(path: string) {
  return path.startsWith(`${apiPrefix}/`) ? path.slice(apiPrefix.length) : path;
}

/** `GET /projects/{id}`: an operation in `lib/api-catalog.ts`. */
export function operationKey(method: string, path: string) {
  return `${method.toUpperCase()} ${routeOf(path)}`;
}

const catalog = new Map(
  apiGroups.flatMap((group) => Object.entries(group.operations).map(([key, title]) => [key, { group, title }])),
);

/** The title of an operation: the catalog's, or its route when the catalog misses it. */
export function operationTitle(method: string, path: string) {
  return catalog.get(operationKey(method, path))?.title ?? routeOf(path);
}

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
 *
 * The result is upgraded to OpenAPI 3.2 here, as fumadocs-openapi does when it loads a document on the
 * server: the browser, which gets this result as it is (components/api-page.tsx), renders the same
 * document as the server built the pages from. The document must hold all it refers to (no external `$ref`).
 */
export function prepareApiDocument(document: ApiDocument): Document {
  const paths = Object.fromEntries(
    Object.entries(document.paths).map(([path, item]) => [
      path,
      Object.fromEntries(
        Object.entries(item).map(([method, value]) => {
          // the other keys of a path item (`parameters`, `servers`…) are left as they are
          if (!methods.has(method) || typeof value !== 'object' || value === null) return [method, value];
          const operation = value as Operation;
          const entry = catalog.get(operationKey(method, path));

          return [
            method,
            {
              ...operation,
              summary: operationTitle(method, path),
              description: [operation.summary, operation.description].filter(Boolean).join('\n\n') || undefined,
              tags: [entry?.group.name ?? fallbackGroup(path, operation.tags)],
            },
          ];
        }),
      ),
    ]),
  );

  return upgrade(
    {
      ...document,
      servers: document.servers?.length ? document.servers : [{ url: apiExampleServer }],
      tags: apiGroups.map((group) => ({
        name: group.name,
        'x-displayName': group.title,
        description: group.description,
      })),
      paths,
    },
    '3.2',
    { onIncompatible: 'ignore' },
    // the upgrader's types and fumadocs-openapi's describe the same 3.2 document, apart
  ) as unknown as Document;
}
