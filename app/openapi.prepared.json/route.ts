import { prepareApiDocument } from '@/lib/openapi-document';
import document from '@/openapi.json';

// a file of the static site: the document as the API pages render it, prepared once here and not in each browser
export const dynamic = 'force-static';

export function GET() {
  return Response.json(prepareApiDocument(document));
}
