# forgust.dev

The website and documentation of [Forgust](https://github.com/forgust-dev/forgust),
built with [Next.js](https://nextjs.org) and [Fumadocs](https://fumadocs.dev).

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run lint       # Biome
```

| Path                              | What                                                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `app/(home)`                      | Landing page and footer                                                                                     |
| `app/docs`                        | Documentation layout                                                                                        |
| `content/docs`                    | Documentation pages (MDX); each folder's `meta.json` orders its sidebar. Not published yet, see below       |
| `app/(home)/roadmap`              | The roadmap page, drawn from `lib/roadmap.ts`: tick a task by changing its `todo(...)` to `done(...)`       |
| `openapi.json`                    | The API document of the documented release, shown as the API reference under `/docs/api` (`lib/openapi.ts`) |
| `public/screenshots`              | App screenshots (light and dark), from the Forgust repository                                               |
| `public/smart-view/forgust.html`  | The live Smart View of the landing page, written by `scripts/gen-smart-view.sh`                             |
| `scripts/gen-config-reference.py` | Regenerates `content/docs/reference/configuration.mdx` from `forgust.example.toml`                          |

To update the API reference, replace `openapi.json` with the one of the new release:

```bash
git -C ../forgust show v0.8.0:web/openapi.json > openapi.json
scripts/gen-smart-view.sh   # the Smart View of the landing page, from ../forgust as checked out
```

Then set `currentVersion` in `lib/shared.ts` and the version named in `content/docs/api/index.mdx`.

## Publishing the guides

Only the landing page, the roadmap and the API reference are published. The guides under `content/docs` are
skeletons: while `docsEnabled` in `lib/shared.ts` is off they have no page, no search entry and no Markdown
copy, and `/docs` redirects to `/docs/api`. To publish them, turn it on and point the landing page's and the footer's links back to the guides.

Pages under construction show a "Work in progress" callout.
