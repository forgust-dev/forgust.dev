import type * as PageTree from 'fumadocs-core/page-tree';
import { createGetUrl, llms, loader } from 'fumadocs-core/source';
import { lucideIconsPlugin } from 'fumadocs-core/source/lucide-icons';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import { defineDocs } from 'fumadocs-mdx/macro';
import { apiGroups, apiSections } from './api-catalog';
import { openapi } from './openapi';
import { operationKey } from './openapi-document';
import { apiRoute, docsEnabled, docsRoute } from './shared';

const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    schema: pageSchema,
    postprocess: {
      includeProcessedMarkdown: true,
    },
  },
  meta: {
    schema: metaSchema,
  },
});

/** Folder of the API reference inside the docs: a page per group of `lib/api-catalog.ts`, listing its operations. */
export const apiDir = 'api';

const api = await openapi.staticSource({
  baseDir: apiDir,
  // the tags of the prepared document are the groups of the catalog: a page each, not one per operation,
  // which made a site of 500 MB (every page carries the sidebar, then 430 entries long)
  per: 'tag',
  meta: true,
});

/** The group of a page of the API reference, `api/projects.mdx`. */
function groupOf(path: string) {
  return apiGroups.find((group) => path === `${apiDir}/${group.name}.mdx`);
}

/** The operations of `openapi.json`, by their key in the catalog. */
const documented = new Set<string>();
/** The groups with an operation, by page name. */
const pages = new Set<string>();
for (const file of api.files) {
  if (file.type !== 'page') continue;
  const { operations = [], ...props } = file.data.getOpenAPIPageProps();
  for (const { method, path } of operations) documented.add(operationKey(method, path));
  pages.add(file.path.slice(apiDir.length + 1).replace(/\.mdx$/, ''));

  const group = groupOf(file.path);
  if (!group) continue;
  // the document lists operations by route: the page and its table of contents follow the catalog
  const keys = Object.keys(group.operations);
  const titles = Object.values(group.operations);
  const rank = (index: number, length: number) => (index === -1 ? length : index);
  const sorted = [...operations].sort(
    (a, b) =>
      rank(keys.indexOf(operationKey(a.method, a.path)), keys.length) -
      rank(keys.indexOf(operationKey(b.method, b.path)), keys.length),
  );
  Object.assign(file.data, {
    icon: group.icon,
    getOpenAPIPageProps: () => ({ ...props, operations: sorted }),
    toc: [...file.data.toc].sort(
      (a, b) =>
        rank(titles.indexOf(String(a.title)), titles.length) - rank(titles.indexOf(String(b.title)), titles.length),
    ),
  });
}
const catalogued = new Set(apiGroups.flatMap((group) => Object.keys(group.operations)));
const missing = [...documented].filter((key) => !catalogued.has(key));
const stale = [...catalogued].filter((key) => !documented.has(key));
if (missing.length > 0) {
  console.warn(`[api-catalog] titled with their route, add them to lib/api-catalog.ts:\n  ${missing.join('\n  ')}`);
}
if (stale.length > 0) {
  console.warn(`[api-catalog] not in openapi.json, remove them from lib/api-catalog.ts:\n  ${stale.join('\n  ')}`);
}

// the generated `meta.json` lists the pages in the order of the document's tags
for (const file of api.files) {
  if (file.type !== 'meta' || file.path !== `${apiDir}/meta.json`) continue;
  const known = new Set(apiGroups.map((group) => group.name));
  const sections = apiSections.flatMap((section) => {
    const names = section.groups.map((group) => group.name).filter((name) => pages.has(name));
    if (names.length === 0) return [];

    return section.title ? [`---${section.title}---`, ...names] : names;
  });

  Object.assign(file.data, {
    title: 'API reference',
    icon: 'Braces',
    // `index` is content/docs/api/index.mdx, and groups missing from the catalog come last
    pages: ['index', ...sections, ...(file.data.pages ?? []).filter((name) => !known.has(name))],
  });
}

const getDocsUrl = createGetUrl(docsRoute);
const getApiUrl = createGetUrl(apiRoute);

const guides = docs.toFumadocsSource();
// until the guides are published, only the introduction of the API reference is
if (!docsEnabled) guides.files = guides.files.filter((file) => file.path.startsWith(`${apiDir}/`));

// See https://fumadocs.dev/docs/headless/source-api for more info
export const source = loader(
  { docs: guides, openapi: api },
  {
    baseUrl: docsRoute,
    // the API reference is a section of its own: `api/auth/…` is served at `/api-reference/auth/…`
    url: (slugs, locale) => (slugs[0] === apiDir ? getApiUrl(slugs.slice(1), locale) : getDocsUrl(slugs, locale)),
    plugins: [lucideIconsPlugin(), openapi.loaderPlugin()],
  },
);

export function isApiPage(page: { slugs: string[] }) {
  return page.slugs[0] === apiDir;
}

function isApiFolder(node: PageTree.Node): node is PageTree.Folder {
  return node.type === 'folder' && source.getNodeMeta(node)?.path === `${apiDir}/meta.json`;
}

/** The sidebar of the docs: the whole tree, without the API reference. */
export function getDocsTree(): PageTree.Root {
  const tree = source.getPageTree();

  return { ...tree, children: tree.children.filter((node) => !isApiFolder(node)) };
}

/** The sidebar of the API reference: its folder, as the root. */
export function getApiTree(): PageTree.Root {
  const folder = source.getPageTree().children.find(isApiFolder);
  if (!folder) throw new Error(`no \`${apiDir}\` folder in the page tree`);

  return {
    $id: apiDir,
    type: 'root',
    name: folder.name,
    children: folder.index ? [folder.index, ...folder.children] : folder.children,
  };
}

/** `anchor`: its section in the page of its group. */
export type ApiOperation = { title: string; method: string; path: string; anchor?: string };

/** The operations of a group of the API reference, from its page, in the order of the page. */
export function getApiGroupOperations(page: { url: string }): ApiOperation[] {
  const item = source.getPages().find((candidate) => candidate.url === page.url);
  if (item?.type !== 'openapi') return [];
  const titles = groupOf(item.path)?.operations ?? {};
  const anchors = new Map(item.data.toc.map((entry) => [String(entry.title), entry.url]));

  return (item.data.getOpenAPIPageProps().operations ?? []).map(({ method, path }) => {
    const key = operationKey(method, path);
    const title = titles[key] ?? key.slice(key.indexOf(' ') + 1);

    return { title, method: method.toUpperCase(), path, anchor: anchors.get(title) };
  });
}

export const docsLlms = llms(source, {
  renderPage: async (page) => {
    if (page.type === 'openapi') {
      const lines = getApiGroupOperations(page).map((op) => `- ${op.title}: \`${op.method} ${op.path}\``);

      return [`# ${page.data.title} (${page.url})`, page.data.description, lines.join('\n')]
        .filter(Boolean)
        .join('\n\n');
    }

    return `# ${page.data.title} (${page.url})

${await page.data.getText('processed')}`;
  },
});
