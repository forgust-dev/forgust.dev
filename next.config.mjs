import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  async redirects() {
    return [
      // the API reference was under the docs
      {
        source: '/docs/api/:path*',
        destination: '/api-reference/:path*',
        permanent: true,
      },
      {
        source: '/docs/api.md',
        destination: '/api-reference.md',
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/docs/:path*.md',
        destination: '/llms.mdx/docs/:path*.md',
      },
      {
        source: '/api-reference/:path*.md',
        destination: '/llms.mdx/api-reference/:path*.md',
      },
      {
        source: '/docs/:path*.txt',
        destination: '/llms.mdx/docs/:path*.txt',
      },
    ];
  },
};

export default withMDX(config);
