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

/** Folder of the API reference inside the docs: a folder per group of `lib/api-catalog.ts`, a page per operation. */
export const apiDir = 'api';

/** `get-projects-id-pipelines`: operation ids repeat across tags (`list`, `show`), a page is named after its route. */
function operationName(method: string, path: string) {
  const route = path.replace(/^\/api\/v1/, '').replace(/[^a-z0-9]+/gi, '-');

  return `${method}${route}`.replace(/-$/, '').toLowerCase();
}

const api = await openapi.staticSource({
  baseDir: apiDir,
  per: 'operation',
  // the tags of the prepared document are the groups of the catalog
  groupBy: 'tag',
  meta: true,
  name: (output) =>
    output.type === 'operation' ? operationName(output.item.method, output.item.path) : output.item.name,
});

/** The operations of `openapi.json`, by their key in the catalog. */
const documented = new Set<string>();
/** The groups with an operation, by folder. */
const folders = new Set<string>();
for (const file of api.files) {
  if (file.type !== 'page') continue;
  for (const { method, path } of file.data.getOpenAPIPageProps().operations ?? []) {
    documented.add(operationKey(method, path));
  }
  folders.add(file.path.split('/')[1]);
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

// the generated `meta.json` files list folders and pages in the order of the document's paths
for (const file of api.files) {
  if (file.type !== 'meta') continue;

  if (file.path === `${apiDir}/meta.json`) {
    const known = new Set(apiGroups.map((group) => group.name));
    const sections = apiSections.flatMap((section) => {
      const names = section.groups.map((group) => group.name).filter((name) => folders.has(name));
      if (names.length === 0) return [];

      return section.title ? [`---${section.title}---`, ...names] : names;
    });

    Object.assign(file.data, {
      title: 'API reference',
      icon: 'Braces',
      // `index` is content/docs/api/index.mdx, and groups missing from the catalog come last
      pages: ['index', ...sections, ...(file.data.pages ?? []).filter((name) => !known.has(name))],
    });
    continue;
  }

  const group = apiGroups.find((item) => file.path === `${apiDir}/${item.name}/meta.json`);
  if (!group) continue;
  const order = Object.keys(group.operations).map((key) => {
    const [method, route] = key.split(' ');
    return operationName(method, route);
  });
  const rank = (name: string) => {
    const index = order.indexOf(name);
    return index === -1 ? order.length : index;
  };

  Object.assign(file.data, {
    icon: group.icon,
    // it is the landing page's, and llms.txt would print it twice
    description: undefined,
    // `sort` is stable: operations missing from the catalog keep their order, after the others
    pages: [...(file.data.pages ?? [])].sort((a, b) => rank(a) - rank(b)),
  });
}

/** The landing page of each group, listing its operations: components/api-group-page.tsx. */
const apiGroupPages = {
  files: apiGroups
    .filter((group) => folders.has(group.name))
    .map((group) => ({
      type: 'page' as const,
      path: `${apiDir}/${group.name}/index.mdx`,
      data: {
        title: group.title,
        description: group.description,
        structuredData: { headings: [], contents: [{ heading: undefined, content: group.description }] },
      },
    })),
};

const getDocsUrl = createGetUrl(docsRoute);
const getApiUrl = createGetUrl(apiRoute);

const guides = docs.toFumadocsSource();
// until the guides are published, only the introduction of the API reference is
if (!docsEnabled) guides.files = guides.files.filter((file) => file.path.startsWith(`${apiDir}/`));

// See https://fumadocs.dev/docs/headless/source-api for more info
export const source = loader(
  { docs: guides, openapi: api, apiGroup: apiGroupPages },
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

export type ApiOperation = { title: string; description?: string; url: string; method: string; path: string };

/** The operations of a group of the API reference, from its landing page, in sidebar order. */
export function getApiGroupOperations(page: { url: string }): ApiOperation[] {
  const folder = getApiTree().children.find(
    (node): node is PageTree.Folder => node.type === 'folder' && node.index?.url === page.url,
  );

  return (folder?.children ?? []).flatMap((node) => {
    const item = node.type === 'page' ? source.getNodePage(node) : undefined;
    if (item?.type !== 'openapi') return [];

    return (item.data.getOpenAPIPageProps().operations ?? []).map(({ method, path }) => ({
      title: item.data.title ?? path,
      description: item.data.description,
      url: item.url,
      method: method.toUpperCase(),
      path,
    }));
  });
}

export const docsLlms = llms(source, {
  renderPage: async (page) => {
    if (page.type === 'openapi') {
      const { operations = [] } = page.data.getOpenAPIPageProps();
      const lines = operations.map((op) => `\`${op.method.toUpperCase()} ${op.path}\``);

      return [`# ${page.data.title} (${page.url})`, page.data.description, ...lines].filter(Boolean).join('\n\n');
    }

    if (page.type === 'apiGroup') {
      const lines = getApiGroupOperations(page).map(
        (op) => `- [${op.title}](${op.url}.md): \`${op.method} ${op.path}\``,
      );

      return [`# ${page.data.title} (${page.url})`, page.data.description, lines.join('\n')].join('\n\n');
    }

    return `# ${page.data.title} (${page.url})

${await page.data.getText('processed')}`;
  },
});
