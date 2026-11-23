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
| `content/docs`                    | Documentation pages (MDX); each folder's `meta.json` orders its sidebar                                     |
| `app/(home)/roadmap`              | The roadmap page, drawn from `lib/roadmap.ts`: tick a task by changing its `todo(...)` to `done(...)`       |
| `openapi.json`                    | The API document of the documented release, shown as the API reference under `/docs/api` (`lib/openapi.ts`) |
| `public/screenshots`              | App screenshots (light and dark), from the Forgust repository                                               |
| `scripts/gen-config-reference.py` | Regenerates `content/docs/reference/configuration.mdx` from `forgust.example.toml`                          |

To update the API reference, replace `openapi.json` with the one of the new release:

```bash
git -C ../forgust show v0.6.0:web/openapi.json > openapi.json
```

Pages under construction show a "Work in progress" callout.
