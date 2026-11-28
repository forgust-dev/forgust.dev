import { llms, loader } from 'fumadocs-core/source';
import { lucideIconsPlugin } from 'fumadocs-core/source/lucide-icons';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import { defineDocs } from 'fumadocs-mdx/macro';
import { openapi } from './openapi';
import { apiTags, withoutMethod } from './openapi-document';
import { docsEnabled, docsRoute } from './shared';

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

/** Folder of the API reference inside the docs, one page per operation of `openapi.json`. */
export const apiDir = 'api';

const api = await openapi.staticSource({
  baseDir: apiDir,
  per: 'operation',
  groupBy: 'tag',
  meta: true,
  // operation ids repeat across tags (`list`, `show`): name a page after its method and route
  name: (output) => {
    if (output.type !== 'operation') return output.item.name;
    const route = output.item.path.replace(/^\/api\/v1/, '').replace(/[^a-z0-9]+/gi, '-');

    return `${output.item.method}${route}`.replace(/-$/, '').toLowerCase();
  },
});
for (const file of api.files) {
  // the generated root `meta.json` has no title, and lists the tags in the order the paths use them
  if (file.type === 'meta' && file.path === `${apiDir}/meta.json`) {
    const order = apiTags.map(([name]) => name);
    const rank = (folder: string) => order.indexOf(folder) + 1 || order.length + 1;

    Object.assign(file.data, {
      title: 'API reference',
      icon: 'Braces',
      // `index` is content/docs/api/index.mdx
      pages: ['index', ...[...(file.data.pages ?? [])].sort((a, b) => rank(a) - rank(b))],
    });
  }
}

const guides = docs.toFumadocsSource();
// until the guides are published, only the introduction of the API reference is
if (!docsEnabled) guides.files = guides.files.filter((file) => file.path.startsWith(`${apiDir}/`));

// See https://fumadocs.dev/docs/headless/source-api for more info
export const source = loader(
  { docs: guides, openapi: api },
  {
    baseUrl: docsRoute,
    plugins: [
      lucideIconsPlugin(),
      {
        // a page is titled `GET /projects`; in the sidebar the method is the badge `loaderPlugin` adds
        name: 'forgust:route-names',
        enforce: 'pre',
        transformPageTree: {
          file(node) {
            if (typeof node.name === 'string') node.name = withoutMethod(node.name);

            return node;
          },
        },
      },
      openapi.loaderPlugin(),
    ],
  },
);

export const docsLlms = llms(source, {
  renderPage: async (page) => {
    if (page.type === 'openapi') {
      const { operations = [] } = page.data.getOpenAPIPageProps();
      const lines = operations.map((op) => `\`${op.method.toUpperCase()} ${op.path}\``);

      return [`# ${page.data.title} (${page.url})`, page.data.description, ...lines].filter(Boolean).join('\n\n');
    }

    return `# ${page.data.title} (${page.url})

${await page.data.getText('processed')}`;
  },
});
