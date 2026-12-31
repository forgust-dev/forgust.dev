/**
 * The roadmap shown at /roadmap: sections, their topics, and the tasks of each topic.
 *
 * A task being worked on (a pull request is open) is `wip(...)`. To tick a task, change its
 * `todo(...)` or `wip(...)` to `done(...)`. A task counts as done once it is
 * in a release, not when its branch exists.
 */

export interface RoadmapTask {
  title: string;
  done: boolean;
  /** Being worked on: not done yet. */
  wip?: boolean;
}

export interface RoadmapTopic {
  title: string;
  /** One line under the title. */
  description?: string;
  tasks: RoadmapTask[];
}

export interface RoadmapSection {
  /** Anchor of the section: /roadmap#<id> */
  id: string;
  title: string;
  description: string;
  topics: RoadmapTopic[];
}

const done = (title: string): RoadmapTask => ({ title, done: true });
const todo = (title: string): RoadmapTask => ({ title, done: false });
// biome-ignore lint/correctness/noUnusedVariables: kept for the next task being worked on
const wip = (title: string): RoadmapTask => ({ title, done: false, wip: true });

export const roadmap: RoadmapSection[] = [
  {
    id: 'compliance',
    title: 'Compliance',
    description:
      'What public bodies and regulated teams ask of a forge: the EU Cyber Resilience Act, ANSSI guidance, GDPR and RGAA.',
    topics: [
      {
        title: 'Supply chain of hosted projects',
        description: 'Helping the projects on an instance meet their own obligations.',
        tasks: [
          done('Dependency scanning without internet access: mirrored vulnerability databases'),
          done('SBOM (CycloneDX and SPDX) for each tag, attached to its release'),
          todo('Private security advisories with an embargo'),
          todo('Advisories exported as OSV and CSAF, with a CVE request flow'),
          todo('CRA reporting timers and report drafts on an advisory'),
        ],
      },
      {
        title: 'Audit log',
        tasks: [
          done('Sign-ins, sign-outs, session expiry and refused attempts'),
          done('Permission denials and rejected pushes'),
          done('Role and permission changes, with the value before and after'),
          done('Reads and clones of private repositories, opt-in'),
          done('Documented, versioned event catalogue'),
          todo('Tamper-evident storage: hash chain and a verify command'),
          todo('Export to a SIEM: syslog, JSON lines, OTLP logs'),
          todo('Retention, set separately for events and IP addresses'),
        ],
      },
      {
        title: 'Identity and access',
        tasks: [
          done('OIDC single sign-on'),
          done('Sign-in through the providers alone, and the first administrator made through one'),
          done('TOTP, security keys, passkeys and recovery codes'),
          done('Project and group access tokens'),
          done('Access for a machine given by boxes to tick, which says when it is first used'),
          done(
            'Deploy keys, deploy tokens and access tokens on one page: last use, expiry, and rotation with an overlap',
          ),
          done('An email a week before a deploy key, a deploy token or a project or group access token expires'),
          todo('Maximum token lifetime'),
          done('Session policy: idle timeout, maximum lifetime, active sessions'),
          todo('ProConnect sign-in preset'),
          todo('SAML 2.0'),
          todo('SCIM provisioning and LDAP'),
          todo('Required signed commits per protected branch'),
          todo('Client certificate sign-in (smart card, mTLS)'),
        ],
      },
      {
        title: 'Sovereignty and deployment',
        tasks: [
          todo('No outbound connection by default'),
          todo('security.txt served by every instance, with a configurable contact'),
          done('French interface, chosen by each person'),
          done('Spanish interface'),
          todo('Air-gapped install bundle'),
          done('Encryption key of the stored secrets kept by OpenBao or HashiCorp Vault, with rotation'),
          done("The configuration's secrets and tokens in settings read from OpenBao or HashiCorp Vault"),
          todo('Encryption key kept by an HSM'),
        ],
      },
      {
        title: 'GDPR',
        tasks: [
          todo('User data export, from the UI and the API'),
          todo('Account deletion that keeps history under a ghost account'),
        ],
      },
      {
        title: 'Accessibility',
        tasks: [todo('RGAA 4.1 audit of the core pages, and the fixes')],
      },
      {
        title: 'Group compliance policies',
        description: 'A baseline set on a group that its projects can make stricter, not weaker.',
        tasks: [
          todo('Policies inherited by subgroups and projects'),
          todo('Required jobs and scanners in every pipeline'),
          todo('Required push rules, branch protection and token rules'),
          todo('Group compliance report: which projects miss what'),
          todo('Audited exceptions, with a reason and an expiry'),
        ],
      },
      {
        title: 'Reversibility',
        description: 'Leaving has to be as easy as arriving.',
        tasks: [
          done('Resumable imports from GitLab, GitHub, Gitea and Forgejo, with a dry run'),
          todo("Project export archive, in GitLab's format where possible"),
          todo('Import from an export archive'),
          todo('Group export: every project and subgroup in one run'),
          todo('Export from the UI, the API and the CLI'),
        ],
      },
    ],
  },
  {
    id: 'bot',
    title: 'Forgust bot',
    description:
      'A built-in helper like the ones large open-source projects run, configured in the repository and reacting to events directly: no runner, no webhook.',
    topics: [
      {
        title: 'Commands and triage',
        tasks: [
          done('Slash commands in comments: /assign, /label, /close, /retest, /merge, /rebase…'),
          done('Who may run each command: membership level or CODEOWNERS'),
          done('Automatic labels by path, merge request size and title prefix'),
          done('Reviewer assignment: CODEOWNERS, then round-robin or least loaded'),
          done("/review, /describe and /ask: AI review, a suggested description and answers, with pr-agent's prompts"),
          todo('DCO check on merge requests'),
          todo('Stale issue and merge request handling'),
          todo('Welcome for first-time contributors'),
          todo('Vulnerability reports redirected to a confidential issue'),
          todo('Release notes from labels'),
          todo('AI triage, opt-in: suggested labels and likely duplicates'),
        ],
      },
      {
        title: 'Backports',
        description: 'Fixes reach the supported release branches without hand cherry-picking.',
        tasks: [
          done('/backport command and backport labels'),
          done('Cherry-pick merge request opened on each release branch'),
          done('Conflicts reported with the commands to finish by hand'),
        ],
      },
    ],
  },
  {
    id: 'planning',
    title: 'Planning and community',
    description: 'Organizing work above the single issue, and a place for what is not work.',
    topics: [
      {
        title: 'Issue boards',
        tasks: [
          todo('Board per project: one list per label, cards dragged between lists'),
          todo('Filters, and issues created from a list'),
          todo('Live updates when someone else moves a card'),
          todo('Group boards'),
        ],
      },
      {
        title: 'Sub-issues and epics',
        tasks: [
          todo('Sub-issues, with progress on the parent'),
          todo('Issue relations: blocks, blocked by, related'),
          todo('Epics at group level'),
          todo('Roadmap view: epics and milestones on a timeline'),
        ],
      },
      {
        title: 'Discussions',
        tasks: [
          todo('Categories per project: Q&A, ideas, announcements'),
          todo('Accepted answers'),
          todo('Convert an issue into a discussion, and back'),
          todo('Moderation and search'),
        ],
      },
      {
        title: 'Forks, wikis and snippets',
        tasks: [todo('Forks, and merge requests from forks'), todo('Wikis'), todo('Snippets')],
      },
      {
        title: 'Project health',
        tasks: [
          done('Time to first response, to first review, to merge and to release'),
          done('Contributor counts and bus factor'),
          done('Group analytics across its projects and subgroups'),
          done('Project analytics in the Prometheus metrics, opt-in'),
          todo('Contributor ladder: suggested reviewers and maintainers'),
        ],
      },
      {
        title: 'Issues and notifications',
        tasks: [
          done('Assignees, milestones and due dates'),
          done('Milestones as a path or a calendar: what is late, what comes next, and who has what is left'),
          done('Labels listed by what they are about'),
          done('Issues by whose turn it is, and a board that follows the work by itself, up to production'),
          done('From an issue: take it, make its branch, open its merge request'),
          done('Confidential issues, and internal notes only members see'),
          done('Issue and merge request description templates'),
          done('Emoji reactions on issues, merge requests and comments'),
          done('Replies to the comments of an issue, in threads'),
          done('Mentions and #123 / !45 references, with hover cards'),
          done('Notification levels: an account default and one per project'),
          done('"Your work" inbox: to-dos, review requests, assigned issues'),
        ],
      },
    ],
  },
  {
    id: 'code',
    title: 'Code and review',
    description: 'Reading, reviewing and protecting the code.',
    topics: [
      {
        title: 'Code navigation',
        tasks: [
          done('Go to definition and find references, search-based, with no setup'),
          done('Exact navigation from SCIP indexes uploaded by CI'),
          done('In merge request diffs, on both sides'),
        ],
      },
      {
        title: 'Secret push protection',
        description: 'Refusing a secret at push time, before it leaks.',
        tasks: [
          todo('Pushed content scanned for known token patterns'),
          todo('Audited bypass'),
          todo('Commits made in the browser and through the API covered'),
          todo("Forgust's own tokens revoked when found in a public repository"),
        ],
      },
      {
        title: 'Commit identity',
        tasks: [
          done('Several verified emails per account, to link commits and imported authors'),
          todo('Instance noreply address, to keep an email out of commits'),
        ],
      },
      {
        title: 'Mirroring',
        tasks: [done('Pull mirroring on a schedule'), done('Push mirroring after every change')],
      },
      {
        title: 'Smart View',
        description: 'The repository as blocks, what each one needs and who to ask about it.',
        tasks: [
          done('Blocks and their links found from the manifests, people from the Git history'),
          done('Each new commit of the default branch and of open merge requests mapped by the server'),
          done('History: what each commit changed to the map'),
          done("Each block's CI: its jobs, coverage, tests and open findings, from the reports jobs already upload"),
          done('What a merge request changes to OpenAPI, protobuf and GraphQL contracts and to SQL migrations'),
          done('A merge request drawn on the map: what it changes, what it may break, and who to ask'),
          done('A warning in the merge box when a change to assay.toml would break the map'),
          done('Each language shown, each folder given to the one that fills it'),
          done('Maven, Gradle, .NET, CMake, qmake and vcpkg projects mapped as blocks, with their links'),
          done('What is broken now and who to ask, on the map and the project overview'),
          done('Marks on the map: what an open merge request may break'),
          done('The Smart View in a line on folder pages, findings and merge requests'),
          done('Main parts: the map folded into its main parts, a click away from the overview'),
          done("A block's history in whole sentences, beside the map of a day"),
        ],
      },
      {
        title: 'Review workflow',
        tasks: [
          done('Reviewers, request changes and re-request review'),
          done('Merge requests by whose turn it is, and the steps left before each merge'),
          done('Suggested changes applied with one click'),
          done('Who pushed what, what each push changed, and all that came since your review'),
          done('Comments on several lines, and a keyboard line cursor'),
          done('Auto-merge when every check passes'),
          done('Stacked merge requests: stack map, bottom-up merge, cascade rebase'),
          done('Merge trains, with the rebase and fast-forward methods too'),
          done('Links between a pipeline, its merge request, the issues it closes and its deployments'),
          done('Before a merge, the open merge requests it would put in conflict'),
          done('After a merge, how far the change got: its release, staging, production'),
          done('A merged merge request reverted from its page or with /revert, through another one'),
        ],
      },
      {
        title: 'Review rules',
        tasks: [
          done('CODEOWNERS: sections, required approvals, owners asked to review'),
          done('Commit signature verification, GPG and SSH, with Verified badges'),
          done('Commits made by Forgust (merges, squashes, edits) signed by OpenBao or HashiCorp Vault'),
          done('Push rules: commit messages, author email, branch names, file size'),
          done('Git LFS file locking'),
        ],
      },
      {
        title: 'Code search',
        tasks: [
          done('Default branch indexed after each push'),
          done('Exact text, match case and regular expressions'),
          done('Filters by path, file name and language'),
          done('In a project, a group or the whole instance, limited to readable code'),
          done("GitLab's blob search in /api/v4"),
        ],
      },
      {
        title: 'Repository',
        tasks: [
          done('Editing in the browser: files, branches, commits'),
          done('Web IDE: several files edited and committed together'),
          done('Open a repository in Zed, VS Code, VSCodium, Cursor or IntelliJ from the clone menu'),
          done('Tags and releases, with notes and attached downloads'),
          done('Immutable releases, opt-in: their tag, files and links never change'),
          done('Tags as versions: what each one brought, where it runs, and what waits for the next one'),
          done('Branches by what they are to you, and the merged ones deleted all at once'),
          done('A commit reverted or cherry-picked from its page, without a clone'),
          done(
            'Commits by merge request: what production lacks, what broke the branch, and what is coming in, as a tree',
          ),
          done('Compare: what each of two branches, tags or commits has that the other lacks'),
          done('Search in the project, its organization or everywhere, and a command palette'),
          done('Markdown: Mermaid diagrams to zoom and open full screen, alerts and math'),
          done('A link to lines of code at a commit shows the code itself'),
          done('Project overview: activity, attention notes and project info'),
          done('SHA-256 repositories, chosen at creation; an import keeps its format'),
          done('File previews: 3D models (STL, OBJ, glTF, GLB), and CSV and TSV files as tables'),
          done("A push links to its branch's open merge request, or to the page that opens one"),
          done("A moved project's old address tells Git clients the git remote set-url to run"),
        ],
      },
    ],
  },
  {
    id: 'ci',
    title: 'CI/CD and packages',
    description: 'More from the pipeline data Forgust already stores, and more to publish to.',
    topics: [
      {
        title: 'Flaky tests',
        tasks: [
          todo('Test history across pipelines'),
          todo('Known flaky failures marked in the merge request'),
          todo('Quarantine list, with a reason, an owner and an expiry'),
          todo('Tests page: flakiest, slowest, failure rate over time'),
        ],
      },
      {
        title: 'CI analytics',
        tasks: [
          done('Pipeline duration and success rate over time'),
          done('Slowest and most failing jobs'),
          done('Runner queue time'),
          done('Critical path of a pipeline'),
          done('Coverage from Cobertura and JaCoCo reports: history, change on merge requests, badges'),
          done('Job phases timed: a bar on the job page, phase medians and cache hit rate in analytics'),
          done("Timeline: a pipeline's jobs on one clock, and where each job's time went"),
          done('Caches: hits on the runner host or the server, misses, and bytes saved per week'),
        ],
      },
      {
        title: 'Environments',
        tasks: [
          done('Deployments, review apps that stop by themselves, and protected environments'),
          done('What runs in each environment, and how far behind the default branch it is'),
          done('What the next deployment brings or takes back, breaking changes first'),
          done('What ran where in the last two weeks'),
          done('A roll back from the page of an environment, which first says what it takes away'),
        ],
      },
      {
        title: 'Package registries',
        tasks: [
          done('Python packages: published with uv or twine, installed with uv or pip, and yanked'),
          todo('Generic packages'),
          todo('npm, Maven and Cargo'),
          todo('Dependency proxy'),
        ],
      },
      {
        title: 'Container registry',
        tasks: [
          done('OCI distribution API, Docker and OCI manifests'),
          done('Token auth as in GitLab: passwords, access, deploy and job tokens'),
          done('CI_REGISTRY variables, and private images pulled by runners'),
          done('Cleanup policies and garbage collection'),
          done('Registry page: images, tags, sizes'),
          done('A page for each image and tag: platforms, layers, and the job and commit it came from'),
          done('Helm charts, on a page of their own'),
          done('A cleanup shows what it would remove before it is saved or run'),
        ],
      },
      {
        title: 'Dependency updates',
        description: 'Built-in Renovate: no bot account, token or pipeline to set up.',
        tasks: [
          done('A switch per project, with a default per group'),
          done('Short-lived token per run, scoped to the one project'),
          done('Host rules for private registries, stored encrypted'),
          done('Status, log and "Run now" in the project'),
        ],
      },
      {
        title: 'Security scanning',
        tasks: [
          done('Security reports of pipelines read: GitLab JSON and SARIF'),
          done('Built-in scanners: code, secrets, dependencies, containers, IaC'),
          done('Findings per project, with dismissals and history'),
          done('New and fixed findings on the merge request, optional merge check'),
          done('Alerts with a fixed version, linked to the Renovate merge request'),
        ],
      },
    ],
  },
  {
    id: 'runner',
    title: 'Forgust runner and workflows',
    description:
      "Forgust's own CI format and the runner built for it, released with Forgust. Since Forgust 0.13, pipelines run from .forgust/workflows on the Forgust runner only.",
    topics: [
      {
        title: 'Workflows',
        description: 'CI files in .forgust/workflows, borrowing from GitLab CI and GitHub Actions.',
        tasks: [
          done(
            'Several workflow files, each with its own triggers: push, merge request, tag, manual run, path filters',
          ),
          done('Jobs ordered by needs, run: steps, and services with health checks'),
          done('Matrix and expressions'),
          done(
            'What .gitlab-ci.yml had: environments, Pages, releases, coverage, outputs, concurrency, id-tokens, delayed jobs',
          ),
          done('JUnit results in pipelines and merge requests, artifact browsing, dotenv variables'),
          done(
            'A pipeline per workflow, grouped on commit and merge request pages, pipeline lists, badges and commit statuses',
          ),
          done('Merge checks that wait for every pipeline of the merge request'),
          done('Scheduled runs'),
          done('What each schedule did in the last week, will do in the next, and what stops it'),
          done('Run pipeline and schedules ask for the inputs of the workflow they run, each by its type'),
          done('A workflow with an if:, and jobs planned only when a file exists'),
          done('fail-fast for matrices, and cancel-in-progress on the concurrency of a job'),
          done("Jobs' secrets read from OpenBao or HashiCorp Vault, and temporary credentials that end with the job"),
          done('Protected tags: their pipelines get the protected variables, run only by those who may create the tag'),
          done('[skip ci] in a commit message: no pipeline for its push or merge request'),
          done('Workflows started by other workflows, by how those ended'),
          todo('Converter from .gitlab-ci.yml, as a merge request or a command'),
          done('Jobs run locally, on the working tree: forgust-runner exec'),
          done('JSON schema for editors, and a page and an API that check workflows before they run'),
          todo('Guides for moving from .gitlab-ci.yml and from GitHub Actions'),
        ],
      },
      {
        title: 'Runner',
        tasks: [
          done(
            'One binary, registered with one command, with no inbound port and its own key checked on every connection',
          ),
          done('A live connection to Forgust: jobs pushed at once, logs streamed, cancels delivered in milliseconds'),
          done('Docker executor, rootless Podman too: services, pull policies, CPU and memory limits'),
          done('Pull policy and platform chosen by a job for its images'),
          done('Checkout for images without git, in an image of the runner'),
          done('Runners without Docker, added by one command, their jobs run on the host'),
          done('Time spent in each phase of a job: image pull, services, each step'),
          done('Artifacts and caches, on the runner host and shared through the server or S3-compatible storage'),
          done('Runner pages: live state, machines and latest jobs'),
          done("A runner's processors, memory, disks and caches on its page, and what to look at"),
          done('Runners connected over a post-quantum TLS of their own, never in clear'),
          todo('Drain a runner from its page before host maintenance'),
          todo('Secrets encrypted for the one runner that runs the job'),
          todo('Prometheus metrics of the runner itself, optional'),
          done('Signed images for amd64 and arm64, under the version of Forgust'),
          done('Signed binaries for amd64 and arm64'),
          todo('Install guide, and a guide for moving from GitLab Runner'),
        ],
      },
      {
        title: 'Actions',
        description: 'Reusable steps, pinned when the pipeline is created so a rerun runs the same thing.',
        tasks: [
          done('Actions with uses:, from any OCI registry'),
          done('GitLab CI functions (func.yml)'),
          done('GitHub composite actions, fetched by the server'),
          done('GitHub Docker and JavaScript actions, on a Node 24 the runner ships'),
          done('docker:// steps, pinned to a digest when the pipeline is created'),
          done("Checkout, cache and artifact actions run as Forgust's own steps"),
          done("The job's token kept from actions of other repositories, unless given as an input"),
          done('Allowed action sources per instance, and an admin page listing the actions in use'),
          done('A table of the most used Marketplace actions and what works'),
        ],
      },
      {
        title: 'Speed',
        tasks: [
          todo('Images and Git objects fetched ahead for the jobs coming next'),
          todo('Jobs placed on a runner that already holds their image and cache'),
          done('A local Git mirror per project on each runner host'),
          done('Containers started ahead for the images of jobs, those with services too'),
          todo('Warm pool of VMs restored from snapshots'),
          todo('Benchmarks against GitLab Runner, published'),
        ],
      },
      {
        title: 'More executors',
        tasks: [
          todo(
            'Micro-VM executor: a fresh VM per job, a cache per project, Docker inside without privileged containers',
          ),
          todo('Kubernetes executor'),
          done('Shell executor, for jobs without an image on machines without Docker or KVM'),
        ],
      },
      {
        title: 'Tests',
        tasks: [
          todo('A conformance suite for .forgust/workflows'),
          todo('Fault tests: server restart, network drop, a job cancelled at each phase'),
          todo("Forgust's own CI on .forgust/workflows and the Forgust runner"),
        ],
      },
    ],
  },
  {
    id: 'operations',
    title: 'Operations and scale',
    description: 'Running Forgust as more than one server, and wiring it into the rest of an organization.',
    topics: [
      {
        title: 'High availability',
        tasks: [
          todo('Background jobs that run once across instances'),
          todo('Live updates, rate limits and caches across instances'),
        ],
      },
      {
        title: 'System hooks',
        tasks: [todo('Hooks for instance-wide events')],
      },
      {
        title: 'Admin tools',
        tasks: [
          done('Overview: users, projects, CI activity, runners'),
          done('Storage by kind, project and namespace, with an orphan report'),
          done('Users: block, reset two-factor, sign out everywhere, delete, impersonate'),
          done('Projects: archive, transfer, delete, repack'),
          done('Background jobs and health checks'),
          done('Backups from the UI, and a banner for everyone'),
          done("Versions of the instance's own images chosen from their registry"),
          done('A lost encryption key: what it sealed listed, and taken away to be entered again'),
          done('Backups of PostgreSQL 17 to 19, and a Health check that says when the last one failed or is old'),
        ],
      },
      {
        title: 'Storage quotas',
        tasks: [
          done('Instance default, with overrides per namespace and project'),
          done('Enforced on pushes, LFS, artifacts, registry and uploads'),
          done('Usage bars, a banner at 80 % and 100 %, and an email to Owners'),
        ],
      },
      {
        title: 'Accounts',
        tasks: [
          done('Password reset and email confirmation'),
          done('Security keys as a second factor, and passkeys'),
          done('Rate limits and lockout on failed attempts'),
          done('Avatars, profiles and a contributions calendar'),
          done('Several email addresses per account, confirmed by link or by an administrator'),
        ],
      },
      {
        title: 'Hardening',
        tasks: [
          done('Content Security Policy, HSTS and the other security headers'),
          done('Image proxy for Markdown images from other sites'),
          done('Limits on concurrent Git processes and anonymous heavy reads'),
          done('Token-protected /metrics'),
          done('Refused sign-ins logged for fail2ban, with a filter and a jail'),
          done('Version hidden from signed-out visitors, unless an administrator shows it'),
          done('SSH: post-quantum key exchange; no SHA-1 signatures, DSA keys or RSA keys under 2048 bits'),
          done('A post-quantum SSH host key, ML-DSA-44 with Ed25519, beside the Ed25519 one'),
          done('Post-quantum key exchange with the database, where PostgreSQL allows it'),
        ],
      },
    ],
  },
  {
    id: 'integrations',
    title: 'Integrations',
    description: 'Arriving from GitLab, and working with the tools around a forge.',
    topics: [
      {
        title: 'Migration',
        tasks: [
          done('Import from Gitea and Forgejo: one project, or a whole user or organization'),
          done('Imported authorship given to the account that confirms the source email'),
          done('Group members and group sharing imported'),
          done('Confidential issues and internal notes arrive confidential'),
          done("An imported project's links to its own issues, files and commits lead here"),
        ],
      },
      {
        title: 'MCP server',
        description: "AI assistants act as the token's user, with the usual permission checks.",
        tasks: [
          done('Read tools: code, issues, merge requests, pipelines, findings'),
          done('Write tools: comment, review, commit, run pipelines'),
          done('Prompts for review, pipeline failures and triage'),
          done('OAuth 2.1 with dynamic client registration'),
          done('Typed tool answers'),
          done('Code mode: the whole API through scripts that run in a sandbox on the server'),
          done("Code mode for OAuth clients, limited to the routes of an assistant's work"),
          done('Every write audited, and a switch for the instance'),
          done('How to connect each assistant, from Claude Code to Zed, with its command or its config'),
          done('Your connected assistants in your settings: what each did, and a way to disconnect it'),
        ],
      },
      {
        title: 'Webhooks',
        tasks: [
          done('Pipeline and job events'),
          done('Chat formats: Slack, Discord, Matrix, Mattermost, Teams'),
          done('Deliveries signed as Standard Webhooks'),
          done("Deliveries signed with the instance's own keys, Ed25519 and post-quantum ML-DSA-44 (RFC 9421)"),
        ],
      },
    ],
  },
];

export function countTasks(topics: RoadmapTopic[]) {
  const tasks = topics.flatMap((topic) => topic.tasks);

  return { done: tasks.filter((task) => task.done).length, total: tasks.length };
}
