// Builds Forgust's web app as the recording of the landing page: copied into a copy of the app
// and run there by scripts/gen-app-demo.sh, which sets WEB, SHIM and OUT.
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const base = '/app-demo/';

export default defineConfig({
  root: process.env.WEB,
  base,
  plugins: [
    {
      // the app's pages in memory, not in the address of the frame: on the site that address would be
      // a page that does not exist, shown on a reload or by the Back button
      name: 'recording-router',
      enforce: 'pre',
      transform(code, id) {
        if (!id.endsWith('/src/main.tsx')) return null;
        const patched = code
          .replace(/import \{ BrowserRouter,/, 'import { MemoryRouter,')
          .replace('<BrowserRouter>', '<MemoryRouter initialEntries={[window.__recordingStart]}>')
          .replace('</BrowserRouter>', '</MemoryRouter>')
          // what the page of a full load needs (0.9): the page is the recording's, not the frame's
          .replace(/(?<![\w.])location\.pathname/g, 'new URL(window.__recordingStart, location.href).pathname');
        if (patched.includes('BrowserRouter') || !patched.includes('</MemoryRouter>')) {
          throw new Error('src/main.tsx no longer mounts its router as scripts/app-demo/vite.config.mjs expects');
        }

        return patched;
      },
    },
    react(),
    {
      name: 'recording',
      transformIndexHtml: (html) => ({
        // the stylesheet an instance writes: the recorded one
        html: html.replace('href="/api/v1/highlight.css"', `href="${base}files/api/v1/highlight.css"`),
        // before everything: the app's own scripts find the recording in place
        tags: [{ tag: 'script', children: readFileSync(process.env.SHIM, 'utf8'), injectTo: 'head-prepend' }],
      }),
    },
  ],
  build: {
    outDir: process.env.OUT,
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 4000,
  },
});
