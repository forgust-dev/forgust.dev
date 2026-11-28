'use client';
import type { Document } from 'fumadocs-openapi';
import { createOpenAPIPage } from 'fumadocs-openapi/ui';

export const OpenAPIPage = createOpenAPIPage({
  // forgust.dev is not a Forgust instance: there is nothing to send requests to
  playground: { enabled: false },
  // the document is not in each page's props (`includeDocument` in lib/openapi.ts): loaded once per session
  loadDocument: async (): Promise<Document> => {
    // while the pages are built there is no site to fetch from: prepared in place, in a chunk no browser loads
    if (typeof window === 'undefined') {
      const [{ prepareApiDocument }, { default: document }] = await Promise.all([
        import('@/lib/openapi-document'),
        import('@/openapi.json'),
      ]);

      return prepareApiDocument(document);
    }

    // app/openapi.prepared.json: the same document, prepared at build time
    return (await fetch('/openapi.prepared.json')).json();
  },
});
