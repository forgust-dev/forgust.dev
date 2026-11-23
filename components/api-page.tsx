'use client';
import { createOpenAPIPage } from 'fumadocs-openapi/ui';
import { prepareApiDocument } from '@/lib/openapi-document';

export const OpenAPIPage = createOpenAPIPage({
  // forgust.dev is not a Forgust instance: there is nothing to send requests to
  playground: { enabled: false },
  // its own chunk, shared by every API page
  loadDocument: async () => {
    const { default: document } = await import('@/openapi.json');

    return prepareApiDocument(document) as never;
  },
});
