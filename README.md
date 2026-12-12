# forgust.dev

The website and documentation of [Forgust](https://github.com/forgust-dev/forgust),
built with [Next.js](https://nextjs.org) and [Fumadocs](https://fumadocs.dev).

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run lint       # Biome
```

| Path                              | What                                                                                                                                                                                            |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/(home)`                      | Landing page and footer                                                                                                                                                                         |
| `app/docs`, `app/api-reference`   | Layouts of the documentation and of the API reference (`content/docs/api`, a section of its own)                                                                                                |
| `content/docs`                    | Documentation pages (MDX); each folder's `meta.json` orders its sidebar. A page without `published: true` is locked (see below)                                                                 |
| `app/(home)/roadmap`              | The roadmap page, drawn from `lib/roadmap.ts`: a task is `todo(...)`, `wip(...)` once a pull request is open, then `done(...)`                                                                  |
| `app/(home)/changelog`            | The changelog page, drawn from the releases on GitHub when the site is built (`lib/github.ts`)                                                                                                  |
| `content/blog`                    | Blog posts (MDX, front matter in `lib/blog.ts`), listed under `/blog` by `app/(home)/blog`; kept out of the docs' sidebar and search                                                            |
| `openapi.json`                    | The API document of the documented release, shown as the API reference under `/api-reference` (`lib/openapi.ts`)                                                                                |
| `lib/api-catalog.ts`              | The API reference's sidebar: its sections and groups, and each operation's title, in order                                                                                                      |
| `public/screenshots`              | App screenshots (light and dark) of the landing page and the docs (`<Screenshot name=...>`), taken by `scripts/gen-screenshots.sh` from a seeded instance (the list: `scripts/screenshots.mjs`) |
| `public/smart-view/forgust.html`  | The live Smart View of the landing page, written by `scripts/gen-smart-view.sh`                                                                                                                 |
| `public/app-demo`                 | The live pipeline of the landing page: Forgust's web app showing a recording, written by `scripts/gen-app-demo.sh`                                                                              |
| `scripts/gen-config-reference.py` | Regenerates `content/docs/configuration/options.mdx`, every configuration key, from `config.rs` and the released image                                                                          |
| `scripts/forge-bench`             | Times Forgust, Gitea, Forgejo and GitLab on the same pages; its `summarize.py` writes `lib/forge-bench.ts`, the landing page's comparison                                                       |

## A new Forgust release

```bash
gh workflow run release-docs.yml -f version=0.9.0   # the latest release without -f
```

`.github/workflows/release-docs.yml` refreshes everything below from that release (screenshots and live pipeline
from a seeded instance of its images), builds the site and opens a pull request `docs: forgust X.Y.Z` listing
the operations missing from `lib/api-catalog.ts`. Titles for those and the guides' text stay to be written.

By hand, replace `openapi.json` with the one of the new release:

```bash
git -C ../forgust show v0.8.0:web/openapi.json > openapi.json
scripts/gen-smart-view.sh   # the Smart View of the landing page, from ../forgust as checked out
scripts/gen-app-demo.sh http://127.0.0.1:8080   # the pipeline of the landing page, recorded from a seeded instance of that version
scripts/gen-screenshots.sh http://127.0.0.1:8080   # public/screenshots, from the same instance (or only some: ... code diff)
```

Seed the instance with `SEED_HISTORY=1 python3 deploy/seed.py` (Forgust 0.10 and later): the twelve weeks of
`acme/shop` history it adds are what the analytics screenshots show. On an instance seeded just now,
`DEMO_PIPELINE=$(scripts/demo-pipeline.py http://127.0.0.1:8080)` finds that pipeline (its number is not known
in advance) and waits for it. A new screenshot for the site goes in the list of
`scripts/screenshots.mjs`.

Then set `currentVersion` in `lib/shared.ts` and the version named in `content/docs/api/index.mdx`, and
regenerate the configuration reference, which stops when `config.rs` and the image disagree on the keys,
or when a key has no description (give it one in the script's `NOTES`):

```bash
python3 scripts/gen-config-reference.py ../forgust ghcr.io/forgust-dev/forgust:0.11.0 content/docs/configuration/options.mdx
```

`npm run dev` then warns about the operations missing from `lib/api-catalog.ts` (they show their route
as title, in the group of their tag) and about those it lists that are gone.

## Publishing

The site is static: `npm run build` writes it to `out/`, and `.github/workflows/pages.yml` deploys that to
GitHub Pages on each push to `main` (pull requests are only built). There is no server, so no redirect,
rewrite or proxy: the Markdown copy of a page (`/api-reference/projects.md`) is a file, put next to the
page by the `postbuild` script.

The documentation is written page by page. A page of `content/docs` is published once its front matter
says `published: true`; until then it is locked: the sidebar lists it greyed out with a lock, and it has no
page, no search entry, no Markdown copy and no image (`lib/source.ts`: `source` holds the published pages,
the sidebar alone is drawn from all of them). Link only to published pages: a link to a locked one is a 404.
