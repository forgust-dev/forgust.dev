import { createGetUrl } from 'fumadocs-core/source';

export const appName = 'Forgust';
export const appDescription =
  'A fast, self-hosted code forge written in Rust: Git hosting, code review, issues, CI/CD, a container registry and Pages in a single binary next to Postgres.';
export const siteUrl = 'https://forgust.dev';
export const docsRoute = '/docs';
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
export const quickStartUrl = `${docsRoute}/getting-started/quick-start`;
export const currentVersion = '0.11';

/** The host shown in API examples: the OpenAPI document names no server. */
export const apiExampleServer = 'https://forgust.example.com';

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, 'image.png'];

  return { segments, url: getImageUrl(segments, page.locale) };
}
