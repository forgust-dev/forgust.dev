// Builds Forgust's web app as the recording of the landing page: copied into a copy of the app
// and run there by scripts/gen-app-demo.sh, which sets WEB, SHIM, RECORDING and OUT.
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const base = '/app-demo/';
const { clock, kept } = JSON.parse(readFileSync(process.env.RECORDING, 'utf8'));
const recorded = { clock, kept };

/** Where the app compares the address of the window with its router's: here, the router's alone. */
const addresses = [
  {
    file: '/src/shell/arrive.ts',
    from: '!shown || new URL(window.location.origin + shown.pathname).pathname !== window.location.pathname',
    to: '!shown',
  },
  {
    file: '/src/shell/heading.ts',
    from: '() => written(window.location).href',
    to: '() => at.href',
  },
];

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
    {
      // from 0.16 a page waits for the next one: the app tells that it is being left by the address of
      // the window, which the router in memory never changes. Every page would be one being left, and
      // stay as first drawn: empty
      name: 'recording-address',
      enforce: 'pre',
      transform(code, id) {
        const patch = addresses.find(({ file }) => id.endsWith(file));
        if (!patch) return null;
        if (!code.includes(patch.from)) {
          throw new Error(`${patch.file} no longer reads the address as scripts/app-demo/vite.config.mjs expects`);
        }

        return code.replace(patch.from, () => patch.to);
      },
    },
    react(),
    {
      name: 'recording',
      transformIndexHtml: (html) => ({
        // the stylesheet an instance writes: the recorded one
        html: html.replace('href="/api/v1/highlight.css"', `href="${base}files/api/v1/highlight.css"`),
        // before everything: the app's own scripts find the recording in place
        tags: [
          {
            tag: 'script',
            // what the shim needs before the first answer: the clock of the recording, and what was kept
            children: `window.__recorded=${JSON.stringify(recorded).replace(/</g, '\\u003c')};\n${readFileSync(process.env.SHIM, 'utf8')}`,
            injectTo: 'head-prepend',
          },
        ],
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
