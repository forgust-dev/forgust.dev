import { readFile } from 'node:fs/promises';
import { createOpenAPI } from 'fumadocs-openapi/server';
import { prepareApiDocument } from './openapi-document';

// server-side only
export const openapi = createOpenAPI({
  // 400 kB: pages load it once per session (`loadDocument` in components/api-page.tsx), not in each page's props
  includeDocument: false,
  input: {
    // `openapi.json` is the output of `forgust openapi`, see the README
    forgust: async () => prepareApiDocument(JSON.parse(await readFile('./openapi.json', 'utf8'))),
  },
});
