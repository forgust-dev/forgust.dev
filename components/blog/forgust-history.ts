// Forgust's own history from 0.8.0 to 0.12.0, along first parents: each commit, whether assay maps it (it
// adds or removes a file, or changes one assay reads) and whether it changed the map. The map itself is the
// one this site published at each release (public/smart-view/forgust.html): 22 blocks and 17 links from 0.8.0
// to 0.11.0, then 28 and 26.

export type HistoryCommit = {
  sha: string;
  title: string;
  /** `skipped`: not mapped; `mapped`: mapped, the map as it was; `chapter`: it changed the map. */
  read: 'skipped' | 'mapped' | 'chapter';
  /** The release it is, if one. */
  release?: string;
};

export const forgustHistory: HistoryCommit[] = [
  {
    sha: '1cbcf85',
    title: 'feat: start Forgust with a downloaded compose.yml and docker compose up (#101)',
    read: 'mapped',
  },
  {
    sha: '368d08e',
    title: 'fix(web): a full page load no longer waits 300 ms for each lazy page on its way',
    read: 'mapped',
  },
  { sha: '5f2650d', title: 'fix: clear RUSTSEC-2026-0620 on curve25519-dalek', read: 'skipped' },
  {
    sha: '1b597c6',
    title:
      'feat: line coverage from cobertura and jacoco reports, coverage change on merge requests, coverage badges (#107)',
    read: 'mapped',
  },
  {
    sha: '084c404',
    title: 'docs: add claude code instructions, with backend, ci, migration and web rules scoped by path (#108)',
    read: 'mapped',
  },
  { sha: '95e4f4c', title: 'fix: modern web pass (#100)', read: 'mapped' },
  {
    sha: '1331b22',
    title: 'feat: project analytics with response, review and merge times, open ages and release cadence (#110)',
    read: 'mapped',
  },
  {
    sha: 'b7e5eca',
    title:
      'feat: ci analytics with pipeline durations, failing and slow jobs, runner wait, critical path and coverage history (#111)',
    read: 'mapped',
  },
  {
    sha: 'a7e5317',
    title:
      "feat: contributors and reviewers in project analytics, from a background count of the default branch's commits, and time from merge to release (#112)",
    read: 'mapped',
  },
  {
    sha: '6c950d9',
    title: 'feat: group analytics across the projects of a group and its subgroups that the viewer can read (#113)',
    read: 'mapped',
  },
  {
    sha: 'b748356',
    title: 'feat: opt-in project analytics in the prometheus metrics, worked out every 15 minutes (#114)',
    read: 'mapped',
  },
  { sha: 'e5e60a8', title: 'chore(deps): bump the web group in /web with 26 updates (#105)', read: 'mapped' },
  { sha: 'e875bb2', title: 'chore(deps): bump the github-actions group with 4 updates (#104)', read: 'mapped' },
  { sha: '03ca4c2', title: 'chore(deps): bump gitlab/gitlab-runner (#103)', read: 'mapped' },
  {
    sha: '8ccfca3',
    title: 'chore(deps): bump the docker group across 1 directory with 2 updates (#102)',
    read: 'mapped',
  },
  {
    sha: '143231e',
    title:
      "feat: a project opens on its overview, with stars, the menu's attention notes, section menus and a phone bar (#117)",
    read: 'mapped',
  },
  { sha: 'fa4b709', title: 'chore: release 0.9.0 (#118)', read: 'mapped', release: '0.9.0' },
  {
    sha: '0051e55',
    title: 'feat: session policy, with an idle timeout, a maximum lifetime and the list of active sessions (#120)',
    read: 'mapped',
  },
  {
    sha: 'e39caae',
    title: 'fix: the reverse proxy is trusted for client addresses in docker, and a missing trust is logged',
    read: 'mapped',
  },
  {
    sha: '2cf37c7',
    title: 'fix: /metrics needs a token on an instance others reach, and is never served through a proxy',
    read: 'mapped',
  },
  {
    sha: 'e1d40f1',
    title: 'fix: compose publishes plain http on loopback only, for the reverse proxy',
    read: 'mapped',
  },
  {
    sha: 'ae7de0e',
    title:
      'fix: the server warns at start when an exposed instance runs on plain http or the default database password',
    read: 'skipped',
  },
  {
    sha: 'f4387ae',
    title: "fix: signed-out markdown previews do not send other sites' images through the image proxy",
    read: 'skipped',
  },
  { sha: '518f38b', title: 'fix(deps): ssh and webauthn on rsa 0.10, which fixes the marvin attack', read: 'skipped' },
  {
    sha: 'ce2c0ef',
    title: "fix: oidc sign-in talks to providers with the server's http client, which has post-quantum key exchange",
    read: 'mapped',
  },
  { sha: 'e163cf6', title: "fix: the line between a pipeline's stages is level with their icons", read: 'skipped' },
  {
    sha: '41c679a',
    title: "fix: a diff's files sit on the page, without a white band under the last one in light",
    read: 'skipped',
  },
  {
    sha: 'c6912de',
    title: "fix: the banner's end date is picked on the calendar, as a project's dates, with its time beside it",
    read: 'skipped',
  },
  {
    sha: '04ab109',
    title: "fix: the admin area's runners page says what it is, as the other automation pages",
    read: 'skipped',
  },
  {
    sha: '3b9cd50',
    title: "fix: a release's date is picked on the calendar too, with its time beside it",
    read: 'skipped',
  },
  { sha: '6478809', title: "fix: enter in a date field leaves an input method's composition alone", read: 'skipped' },
  {
    sha: '808babb',
    title: 'fix: editing a release leaves its date as it was unless the date is changed',
    read: 'skipped',
  },
  {
    sha: '54dd6e4',
    title: 'fix: an edited release whose date is emptied is dated now, as its hint says',
    read: 'skipped',
  },
  {
    sha: '0c92012',
    title: "feat: charts drawn with recharts: round axes, a step's values in one tip, pipelines stacked by outcome",
    read: 'mapped',
  },
  { sha: '1c2cd8d', title: 'fix: chart columns on whole screen pixels, the tip above the pointer', read: 'skipped' },
  {
    sha: '03efc46',
    title:
      'fix: charts sized on whole screen pixels, so columns stay sharp at 125 and 150 %, and a step without values keeps its tip',
    read: 'skipped',
  },
  { sha: '622c4ec', title: 'chore: release 0.9.1 (#123)', read: 'mapped', release: '0.9.1' },
  {
    sha: '0e6c6d4',
    title: 'feat: a built-in bot for commands in comments, auto-labels and reviewer assignment (#82)',
    read: 'mapped',
  },
  {
    sha: 'b43c196',
    title:
      'feat: a pipeline leads to its merge request, a job to its pipeline and environment, a merge request to the issues it closes, a deployment to its pipeline and merge request (#129)',
    read: 'mapped',
  },
  {
    sha: 'c51bfcd',
    title:
      'feat: an optional twelve weeks of acme/shop history in the demo seed, for analytics, and the analytics screenshot (#131)',
    read: 'mapped',
  },
  {
    sha: 'ede7807',
    title: 'fix: the pull mirror sweep reads its scheduled payload, so pull mirrors sync on their own again (#132)',
    read: 'skipped',
  },
  {
    sha: 'd62e8d1',
    title: 'chore(deps): bump the docker-compose group across 2 directories with 1 update (#124)',
    read: 'mapped',
  },
  { sha: 'c4a9091', title: 'chore(deps): bump the web group in /web with 11 updates (#125)', read: 'mapped' },
  { sha: '75e4f79', title: "feat: the overview's activity and project info (#126)", read: 'mapped' },
  { sha: '3d236b8', title: 'feat: sha-256 repositories (#130)', read: 'mapped' },
  { sha: '39afa48', title: 'chore(deps): bump the rust group with 105 updates (#128)', read: 'mapped' },
  { sha: 'cf3271d', title: 'chore: release 0.10.0 (#133)', read: 'mapped', release: '0.10.0' },
  { sha: '14350e3', title: 'fix: copy buttons over plain http, and say when a copy fails (#135)', read: 'mapped' },
  {
    sha: 'bf52eef',
    title: 'feat: previews of 3d models (stl, obj, gltf, glb) and of csv and tsv files as tables (#136)',
    read: 'mapped',
  },
  { sha: 'c717c49', title: 'chore: rust 1.100', read: 'mapped' },
  {
    sha: '12fe661',
    title: 'fix(deps): serde_json 1.0.157 for RUSTSEC-2026-0649 and RUSTSEC-2026-0650',
    read: 'skipped',
  },
  {
    sha: '6d131b9',
    title: 'refactor: raw files read one way, a table and its copy from one download (#137)',
    read: 'skipped',
  },
  {
    sha: 'f63777c',
    title: 'chore: version hints in bug reports, issue-first pull requests, and ai disclosure in the template (#148)',
    read: 'mapped',
  },
  {
    sha: '0968082',
    title: 'feat!: show the version at the foot of the sign-in pages, behind a setting off by default (#146)',
    read: 'mapped',
  },
  {
    sha: '29651b7',
    title: 'chore(deps): bump the docker group across 3 directories with 2 updates (#139)',
    read: 'mapped',
  },
  {
    sha: '15d042e',
    title: 'chore(deps): bump the docker-compose group across 2 directories with 2 updates (#140)',
    read: 'mapped',
  },
  { sha: '1a2ef5b', title: 'chore(deps): bump actions/setup-node (#141)', read: 'mapped' },
  { sha: 'ffa9043', title: 'chore(deps): bump the web group in /web with 14 updates (#142)', read: 'mapped' },
  { sha: 'db31830', title: 'chore(deps): bump the rust group with 21 updates (#143)', read: 'skipped' },
  { sha: 'fbd41ec', title: 'chore: release 0.11.0 (#150)', read: 'mapped', release: '0.11.0' },
  { sha: 'bb7f80c', title: 'feat: forgust runner, its docker executor and the runner pages (#144)', read: 'chapter' },
  {
    sha: '2e6f72a',
    title: 'feat: artifacts and caches for .forgust/workflows jobs on the Forgust runner (#151)',
    read: 'mapped',
  },
  {
    sha: 'e588a36',
    title: 'feat: runtime expressions, step files and workflow commands for .forgust/workflows (#163)',
    read: 'chapter',
  },
  { sha: '478da55', title: 'chore(deps): bump the web group in /web with 9 updates (#161)', read: 'mapped' },
  { sha: 'a97518b', title: 'chore(deps): bump alpine (#160)', read: 'mapped' },
  {
    sha: '6e441bc',
    title: 'chore(deps): bump the rust group across 1 directory with 16 updates (#164)',
    read: 'mapped',
  },
  { sha: 'd9ac0cb', title: 'fix(deps): bump lettre to 0.11.26 for RUSTSEC-2026-0665..0669 (#169)', read: 'skipped' },
  { sha: 'c19efbf', title: 'test: use random nonces in runner auth tests (#170)', read: 'mapped' },
  {
    sha: '2acf664',
    title: "feat: an install card on a public project's overview, each command confirmed by its registry (#149)",
    read: 'mapped',
  },
  { sha: 'fba93d0', title: 'chore(deps): bump the web group in /web with 2 updates (#167)', read: 'skipped' },
  {
    sha: '04bbb8d',
    title: 'chore(deps): bump the rust group across 1 directory with 10 updates (#168)',
    read: 'mapped',
  },
  { sha: 'c06efd7', title: 'fix: roll back failed OAuth refreshes (#166)', read: 'skipped' },
  {
    sha: '74c6179',
    title: 'feat: go to definition and find references in files and diffs, search-based with tree-sitter (#172)',
    read: 'mapped',
  },
  {
    sha: '2fba435',
    title: 'feat: exact go to definition and find references from scip indexes uploaded by ci (#173)',
    read: 'mapped',
  },
  {
    sha: '6b2b76a',
    title: "feat: an icon per file type in trees and lists, turned off in your settings' appearance (#175)",
    read: 'mapped',
  },
  { sha: '782c23b', title: 'chore: release 0.12.0 (#176)', read: 'mapped', release: '0.12.0' },
];
