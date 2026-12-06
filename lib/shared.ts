import { createGetUrl } from 'fumadocs-core/source';

export const appName = 'Forgust';
export const appDescription =
  'A fast, self-hosted code forge written in Rust: Git hosting, code review, issues, CI/CD, a container registry and Pages in a single binary next to Postgres.';
export const siteUrl = 'https://forgust.dev';
export const docsRoute = '/docs';
/**
 * The guides under `content/docs` are not published yet: only the API reference is. While this is off,
 * their pages, search entries and Markdown copies do not exist, and `/docs` goes to the API reference.
 */
export const docsEnabled = false;
/** The API reference: pages of the docs source (`content/docs/api`), shown as a section of their own. */
export const apiRoute = '/api-reference';
export const docsImageRoute = '/og/docs';
/** The blog: articles of `content/blog`, apart from the docs. */
export const blogRoute = '/blog';

/** The repository of this site (for "Edit on GitHub" links). */
export const gitConfig = {
  user: 'forgust-dev',
  repo: 'forgust.dev',
  branch: 'main',
};

/** The Forgust repository itself. */
export const productRepoUrl = 'https://github.com/forgust-dev/forgust';
export const quickStartUrl = `${productRepoUrl}#quick-start`;
export const currentVersion = '0.10';

/** The host shown in API examples: the OpenAPI document names no server. */
export const apiExampleServer = 'https://forgust.example.com';

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, 'image.png'];

  return { segments, url: getImageUrl(segments, page.locale) };
}
