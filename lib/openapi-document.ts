import { upgrade } from '@scalar/openapi-upgrader';
import type { Document } from 'fumadocs-openapi';
import { apiExampleServer } from './shared';

/** Sidebar order and titles of the API reference; a tag missing here still gets a folder, named after the tag. */
export const apiTags: [name: string, title: string][] = [
  ['auth', 'Authentication'],
  ['user', 'Users'],
  ['groups', 'Groups'],
  ['projects', 'Projects'],
  ['repository', 'Repository'],
  ['merge_requests', 'Merge requests'],
  ['issues', 'Issues'],
  ['releases', 'Releases'],
  ['ci', 'CI/CD'],
  ['registry', 'Container registry'],
  ['security', 'Security scanning'],
  ['renovate', 'Dependency updates'],
  ['ai_review', 'AI review'],
  ['smart_view', 'Smart View'],
  ['imports', 'Imports'],
  ['admin', 'Administration'],
];

const apiPrefix = '/api/v1';

/** The keys of a path item that are operations: the others (`parameters`, `servers`…) are left as they are. */
const methods = new Set(['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace', 'query']);

/** `GET /projects` to `/projects`: the sidebar shows the method as a badge, not twice. */
export const withoutMethod = (title: string) => title.replace(/^[A-Z]+ (?=\/)/, '');

type Operation = { summary?: string; description?: string; [key: string]: unknown };
type ApiDocument = { servers?: unknown[]; paths: Record<string, Record<string, unknown>> };

/**
 * What the pages need and `forgust openapi` does not write: a server for the examples, titled tags, and
 * a short title per operation. Summaries are whole sentences (the first paragraph of a doc comment),
 * so they become the description, and the method and the route are the title.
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
        Object.entries(item).map(([key, value]) => {
          if (!methods.has(key) || typeof value !== 'object' || value === null) return [key, value];
          const operation = value as Operation;
          const route = path.startsWith(apiPrefix) ? path.slice(apiPrefix.length) : path;

          return [
            key,
            {
              ...operation,
              summary: `${key.toUpperCase()} ${route}`,
              description: [operation.summary, operation.description].filter(Boolean).join('\n\n') || undefined,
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
      tags: apiTags.map(([name, title]) => ({ name, 'x-displayName': title })),
      paths,
    },
    '3.2',
    { onIncompatible: 'ignore' },
    // the upgrader's types and fumadocs-openapi's describe the same 3.2 document, apart
  ) as unknown as Document;
}
