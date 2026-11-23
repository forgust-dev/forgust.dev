import { isMarkdownPreferred, rewritePath } from 'fumadocs-core/negotiation';
import { type NextRequest, NextResponse } from 'next/server';
import { apiRoute, docsRoute } from '@/lib/shared';

const rewrites = [docsRoute, apiRoute].map(
  (route) => rewritePath(`${route}{/*path}`, `/llms.mdx${route}{/*path}.md`).rewrite,
);

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // files like `/docs/page.md` are served by the rewrites of the Next.js config
  const result =
    isMarkdownPreferred(request) &&
    !/\.(md|txt)$/.test(pathname) &&
    rewrites.reduce<string | false>((found, rewrite) => found || rewrite(pathname), false);

  if (result) {
    return NextResponse.rewrite(new URL(result, request.nextUrl), {
      // this URL has two representations, selected by `Accept`
      headers: { Vary: 'Accept' },
    });
  }

  return NextResponse.next();
}
