import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  // the site is static files in out/, served by GitHub Pages: no server, so no rewrite, redirect or proxy
  output: 'export',
  images: { unoptimized: true },
  // `next dev` from another machine: the names it is opened under, as DEV_ORIGINS=10.0.0.5,my-laptop.lan.
  // Without them its scripts are refused there, and nothing on the page answers
  allowedDevOrigins: process.env.DEV_ORIGINS?.split(',') ?? [],
};

export default withMDX(config);
