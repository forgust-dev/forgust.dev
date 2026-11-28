import { createOpenAPI } from 'fumadocs-openapi/server';
import { prepareApiDocument } from './openapi-document';

// server-side only
export const openapi = createOpenAPI({
  // 400 kB: pages load it once per session (`loadDocument` in components/api-page.tsx), not in each page's props
  includeDocument: false,
  input: {
    // `openapi.json` is the output of `forgust openapi`, see the README. Imported, not read from the
    // working directory: it is then part of the build wherever the site runs
    forgust: async () => prepareApiDocument((await import('@/openapi.json')).default),
  },
});
