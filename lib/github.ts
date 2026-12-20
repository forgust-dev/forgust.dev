import { productRepoUrl } from './shared';

/**
 * What the site reads from GitHub about the Forgust repository, when it is built: it shows what was
 * there at its last deployment. Without an answer from GitHub the build goes on, and the page does
 * without. `GITHUB_TOKEN`, when set, lifts the limit on anonymous requests (.github/workflows/pages.yml).
 */
async function github<T>(path: string): Promise<T | null> {
  const token = process.env.GITHUB_TOKEN;
  try {
    const res = await fetch(
      `${productRepoUrl.replace('https://github.com/', 'https://api.github.com/repos/')}${path}`,
      {
        headers: { Accept: 'application/vnd.github+json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      },
    );

    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/** The stars of the repository. */
export async function getStars(): Promise<number | null> {
  const count = (await github<{ stargazers_count?: unknown }>(''))?.stargazers_count;

  return typeof count === 'number' ? count : null;
}

export type ReleaseSection = { title: string; items: string[] };
export type Release = {
  /** `0.8.0` */
  version: string;
  /** `2026-11-27` */
  date: string;
  url: string;
  /** What it says before its first list, if anything. */
  intro: string[];
  sections: ReleaseSection[];
};

type GitHubRelease = {
  tag_name: string;
  html_url: string;
  published_at: string | null;
  draft: boolean;
  prerelease: boolean;
  body: string | null;
};

/** Sections of the notes that are for who works on Forgust, or that the site says elsewhere. */
const skipped = new Set(['dependencies', 'internal', 'install']);

/**
 * The notes of a release, as release-please writes them: `###` titles and one line per change, with
 * its pull request and its commit. The commit is dropped when there is a pull request, the lines about
 * images and the runner's archives, a note on upgrading and the link to the comparison too: the page
 * links to the release.
 */
function parseNotes(body: string): Pick<Release, 'intro' | 'sections'> {
  const intro: string[] = [];
  const sections: ReleaseSection[] = [];
  let current: ReleaseSection | null = null;
  let skipping = false;

  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    // what to download and how to upgrade are the release page's (a `> [!NOTE]` block, the runner's archives)
    if (
      !line ||
      /^images?:/i.test(line) ||
      /^the runner for a machine without docker/i.test(line) ||
      line.startsWith('>') ||
      line.startsWith('**Full Changelog**')
    )
      continue;
    const title = /^#{2,}\s+(.*)$/.exec(line)?.[1];
    if (title) {
      skipping = skipped.has(title.toLowerCase());
      current = skipping ? null : { title, items: [] };
      if (current) sections.push(current);
      continue;
    }
    if (skipping) continue;
    const item = /^[*-]\s+(.*)$/.exec(line)?.[1];
    if (item) {
      // `… (#89) (e171895)` or `… (#89) (e171895), by @someone`: the commit only for a line with no pull
      // request, `by @someone` kept without its comma, and without the emoji some lists start with
      const text = (/\(#\d+\)/.test(item) ? item.replace(/\s*\([0-9a-f]{7,40}\)(?=,|$)/, '') : item)
        .replace(/,\s*(by @[\w-]+)$/, ' $1')
        .replace(/^[^\p{L}\p{N}*`[(]+/u, '');
      if (!current) {
        current = { title: '', items: [] };
        sections.push(current);
      }
      // commit subjects are written without a capital: a line of notes starts with one
      current.items.push(text.charAt(0).toUpperCase() + text.slice(1));
    } else if (!current) intro.push(line);
  }

  // `**breaking:** …`, in Features or Bug Fixes: a category of its own, first, without the word
  const breaking: ReleaseSection = { title: 'Breaking changes', items: [] };
  for (const section of sections) {
    section.items = section.items.filter((item) => {
      const rest = /^\*\*breaking:?\*\*:?\s*(.*)$/i.exec(item)?.[1];
      if (rest === undefined) return true;
      breaking.items.push(rest.charAt(0).toUpperCase() + rest.slice(1));
      return false;
    });
  }

  return { intro, sections: [breaking, ...sections].filter((section) => section.items.length > 0) };
}

/** `feat: `, `fix(web)!: `: the type a commit subject starts with. */
const commitType = /^\w+(\([^)]*\))?!?:\s*/;

/**
 * A line GitHub cut with `…`, as it cuts a squashed pull request's long title, made whole again from the
 * pull request's commit that starts the same way. Kept as it is without an answer from GitHub.
 */
async function whole(item: string): Promise<string> {
  const cut = /^(.*?)\s*…\s*(\(#(\d+)\).*)$/.exec(item);
  if (!cut) return item;
  const [, start, rest, pull] = cut;
  const commits = await github<{ commit: { message: string } }[]>(`/pulls/${pull}/commits?per_page=100`);
  const subject = commits
    ?.map(({ commit }) => commit.message.split('\n')[0].replace(commitType, '').trim())
    .find((text) => text.toLowerCase().startsWith(start.toLowerCase()) && text.length > start.length);
  return subject ? `${subject.charAt(0).toUpperCase()}${subject.slice(1)} ${rest}` : item;
}

/** The published releases, the latest first. */
export async function getReleases(): Promise<Release[] | null> {
  const releases: GitHubRelease[] = [];
  // a hundred a page, drafts included: until a page is not full
  for (let page = 1; ; page++) {
    const some = await github<GitHubRelease[]>(`/releases?per_page=100&page=${page}`);
    if (!Array.isArray(some)) return null;
    releases.push(...some);
    if (some.length < 100) break;
  }

  return Promise.all(
    releases
      .filter((release) => !release.draft && !release.prerelease)
      .map(async (release) => {
        const { intro, sections } = parseNotes(release.body ?? '');
        return {
          version: release.tag_name.replace(/^v/, ''),
          date: (release.published_at ?? '').slice(0, 10),
          url: release.html_url,
          intro,
          sections: await Promise.all(
            sections.map(async (section) => ({ ...section, items: await Promise.all(section.items.map(whole)) })),
          ),
        };
      }),
  );
}
