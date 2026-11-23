# forgust.dev

The website and documentation of [Forgust](https://github.com/forgust-dev/forgust),
built with [Next.js](https://nextjs.org) and [Fumadocs](https://fumadocs.dev).

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run lint       # Biome
```

| Path                              | What                                                                                                             |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `app/(home)`                      | Landing page and footer                                                                                          |
| `app/docs`, `app/api-reference`   | Layouts of the documentation and of the API reference (`content/docs/api`, a section of its own)                 |
| `content/docs`                    | Documentation pages (MDX); each folder's `meta.json` orders its sidebar                                          |
| `app/(home)/roadmap`              | The roadmap page, drawn from `lib/roadmap.ts`: tick a task by changing its `todo(...)` to `done(...)`            |
| `openapi.json`                    | The API document of the documented release, shown as the API reference under `/api-reference` (`lib/openapi.ts`) |
| `lib/api-catalog.ts`              | The API reference's sidebar: its sections and groups, and each operation's title, in order                       |
| `public/screenshots`              | App screenshots (light and dark), from the Forgust repository                                                    |
| `scripts/gen-config-reference.py` | Regenerates `content/docs/reference/configuration.mdx` from `forgust.example.toml`                               |

To update the API reference, replace `openapi.json` with the one of the new release:

```bash
git -C ../forgust show v0.6.0:web/openapi.json > openapi.json
```

`npm run dev` then warns about the operations missing from `lib/api-catalog.ts` (they show their route
as title, in the group of their tag) and about those it lists that are gone. An old page URL redirects
to the page's new group.

Pages under construction show a "Work in progress" callout.
