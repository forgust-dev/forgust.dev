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
  ['imports', 'Imports'],
];

const apiPrefix = '/api/v1';

type Operation = { summary?: string; description?: string; [key: string]: unknown };
type ApiDocument = { servers?: unknown[]; paths: Record<string, Record<string, Operation>> };

/**
 * What the pages need and `forgust openapi` does not write: a server for the examples, titled tags, and
 * a short title per operation. Summaries are whole sentences (the first paragraph of a doc comment),
 * so they become the description and the route is the title.
 */
export function prepareApiDocument<T extends ApiDocument>(document: T) {
  const paths = Object.fromEntries(
    Object.entries(document.paths).map(([path, item]) => [
      path,
      Object.fromEntries(
        Object.entries(item).map(([method, operation]) => [
          method,
          {
            ...operation,
            summary: path.startsWith(apiPrefix) ? path.slice(apiPrefix.length) : path,
            description: [operation.summary, operation.description].filter(Boolean).join('\n\n') || undefined,
          },
        ]),
      ),
    ]),
  );

  return {
    ...document,
    servers: document.servers ?? [{ url: apiExampleServer }],
    tags: apiTags.map(([name, title]) => ({ name, 'x-displayName': title })),
    paths,
  };
}
