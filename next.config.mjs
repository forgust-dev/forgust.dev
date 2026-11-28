import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  // the site is static files in out/, served by GitHub Pages: no server, so no rewrite, redirect or proxy
  output: 'export',
  images: { unoptimized: true },
};

export default withMDX(config);
