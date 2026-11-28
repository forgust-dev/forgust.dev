import type * as PageTree from 'fumadocs-core/page-tree';
import type { InferPageType } from 'fumadocs-core/source';
import { createGetUrl, llms, loader } from 'fumadocs-core/source';
import { lucideIconsPlugin } from 'fumadocs-core/source/lucide-icons';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import { defineDocs } from 'fumadocs-mdx/macro';
import type { HttpMethods } from 'fumadocs-openapi';
import { apiGroups, apiSections } from './api-catalog';
import { openapi } from './openapi';
import { operationKey, operationTitle } from './openapi-document';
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

const groupByName = new Map(apiGroups.map((group) => [group.name, group]));
/** The operations of `openapi.json`, by their key in the catalog. */
const documented = new Set<string>();
/** The groups with an operation. */
const pages = new Set<string>();

const api = await openapi.staticSource({
  baseDir: apiDir,
  meta: true,
  // a page per group, not one per operation, which made a site of 500 MB (every page carries the
  // sidebar, then 430 entries long). The tags of the prepared document are the groups of the catalog
  per: 'custom',
  toPages(builder) {
    const byGroup = new Map<string, { method: HttpMethods; path: string }[]>();
    for (const { method, path, tags = [] } of builder.extract().operations) {
      documented.add(operationKey(method, path));
      const [name = 'other'] = tags;
      byGroup.set(name, [...(byGroup.get(name) ?? []), { method, path }]);
    }

    for (const [name, operations] of byGroup) {
      const group = groupByName.get(name);
      // the document lists operations by route: the page and its table of contents follow the catalog,
      // the operations it misses after the others
      const order = new Map(Object.keys(group?.operations ?? {}).map((key, index) => [key, index]));
      const rank = (item: { method: string; path: string }) =>
        order.get(operationKey(item.method, item.path)) ?? order.size;

      pages.add(name);
      builder.create({
        type: 'page',
        path: `${name}.mdx`,
        schemaId: builder.id,
        info: { title: group?.title ?? name, description: group?.description },
        operations: [...operations].sort((a, b) => rank(a) - rank(b)),
        webhooks: [],
      });
    }
  },
});

for (const file of api.files) {
  // a page has no icon of its own to give
  const group = file.type === 'page' && groupByName.get(file.path.slice(apiDir.length + 1, -'.mdx'.length));
  if (group) Object.assign(file.data, { icon: group.icon });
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
  const sections = apiSections.flatMap((section) => {
    const names = section.groups.map((group) => group.name).filter((name) => pages.has(name));
    if (names.length === 0) return [];

    return section.title ? [`---${section.title}---`, ...names] : names;
  });

  Object.assign(file.data, {
    title: 'API reference',
    icon: 'Braces',
    // `index` is content/docs/api/index.mdx, and groups missing from the catalog come last
    pages: ['index', ...sections, ...(file.data.pages ?? []).filter((name) => !groupByName.has(name))],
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
    // the API reference is a section of its own: `api/auth` is served at `/api-reference/auth`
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

/** The operations of a page of the API reference, in the order of the page. */
export function getApiGroupOperations(page: InferPageType<typeof source> | undefined): ApiOperation[] {
  if (page?.type !== 'openapi') return [];
  // the table of contents has an entry per operation, in the same order
  const { toc } = page.data;

  return (page.data.getOpenAPIPageProps().operations ?? []).map(({ method, path }, index) => ({
    title: operationTitle(method, path),
    method: method.toUpperCase(),
    path,
    anchor: toc[index]?.url,
  }));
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
