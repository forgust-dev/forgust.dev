import { docsLlms } from '@/lib/source';

export const revalidate = false;

export async function GET() {
  // `serve` answers the files it writes, this one among them
  return (await docsLlms.serve('/llms-full.txt')) ?? new Response(null, { status: 404 });
}
