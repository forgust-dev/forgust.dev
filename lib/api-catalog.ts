/**
 * How the API reference is organized: the sections of its sidebar, the groups in each (a folder
 * with a landing page), and the operations of each group in reading order, with their titles.
 *
 * `forgust openapi` names no operation (its summaries are sentences, they become descriptions) and
 * its tags follow the code's modules, the CI one has 48 operations. An operation is keyed by its
 * method and its route without `/api/v1`; one missing here is titled with its route and lands in
 * the group of its tag (`groupOfTag`), and `lib/source.ts` warns about it.
 */

export type ApiGroup = {
  /** Its folder in URLs, and its tag in the prepared document. */
  name: string;
  title: string;
  description: string;
  /** A Lucide icon. */
  icon: string;
  /** `METHOD /route` → title, in sidebar order. */
  operations: Record<string, string>;
};

export type ApiSection = {
  /** The separator above the groups; the first section has none. */
  title?: string;
  groups: ApiGroup[];
};

export const apiSections: ApiSection[] = [
  {
    groups: [
      {
        name: 'auth',
        title: 'Authentication',
        description:
          'Signing in and its second steps, passkeys, password resets, email confirmation and OAuth consent.',
        icon: 'KeyRound',
        operations: {
          'POST /auth/login': 'Sign in with a password',
          'POST /auth/login/second_factor': 'List second-factor methods',
          'POST /auth/login/totp': 'Finish sign-in with an authenticator code',
          'POST /auth/login/webauthn/start': 'Start sign-in with a security key',
          'POST /auth/login/webauthn': 'Finish sign-in with a security key',
          'POST /auth/login/recovery': 'Finish sign-in with a recovery code',
          'POST /auth/passkey/start': 'Start sign-in with a passkey',
          'POST /auth/passkey/finish': 'Finish sign-in with a passkey',
          'GET /session': 'Get the current session',
          'POST /auth/password/forgot': 'Request a password reset',
          'POST /auth/password/reset': 'Reset a password',
          'POST /auth/email/confirm': 'Confirm an email address',
          'GET /oauth/authorize': 'Get an OAuth authorization request',
          'POST /oauth/authorize': 'Answer an OAuth authorization request',
        },
      },
    ],
  },
  {
    title: 'Code',
    groups: [
      {
        name: 'projects',
        title: 'Projects',
        description:
          'Projects and their members, protected branches and tags, push rule, Pages site, storage and uploads.',
        icon: 'FolderGit2',
        operations: {
          'GET /projects': 'List projects',
          'POST /projects': 'Create a project',
          'GET /projects/{id}': 'Get a project',
          'GET /projects/{id}/members': 'List project members',
          'GET /projects/{id}/users': 'List assignable users',
          'GET /projects/{id}/protected_branches': 'List protected branches',
          'GET /projects/{id}/protected_tags': 'List protected tags',
          'POST /projects/{id}/protected_tags': 'Protect tags',
          'DELETE /projects/{id}/protected_tags/{pt_id}': 'Unprotect tags',
          'GET /projects/{id}/push_rule': 'Get the push rule',
          'PUT /projects/{id}/push_rule': 'Update the push rule',
          'GET /projects/{id}/pages': "Get a project's Pages site",
          'GET /projects/{id}/storage': "Get a project's storage",
          'POST /projects/{id}/uploads': 'Upload a file',
        },
      },
      {
        name: 'repository',
        title: 'Repository',
        description: 'Files and folders, blame, branches, tags, statistics, LFS locks and description templates.',
        icon: 'FileCode',
        operations: {
          'GET /projects/{id}/repository/tree': 'List files and folders',
          'GET /projects/{id}/repository/blob': 'Get a file',
          'GET /projects/{id}/repository/blame': "Get a file's blame",
          'GET /projects/{id}/repository/last_commits': 'Get the last commit of each entry',
          'GET /projects/{id}/repository/branches': 'List branches',
          'POST /projects/{id}/repository/branches': 'Create a branch',
          'POST /projects/{id}/repository/tags': 'Create a tag',
          'DELETE /projects/{id}/repository/tags/{tag}': 'Delete a tag',
          'GET /projects/{id}/repository/stats': 'Get repository statistics',
          'GET /projects/{id}/lfs_locks': 'List LFS locks',
          'GET /projects/{id}/templates/{kind}': 'List description templates',
        },
      },
      {
        name: 'commits',
        title: 'Commits',
        description: 'Commits, their diffs and signatures, and commits made from the browser.',
        icon: 'GitCommitHorizontal',
        operations: {
          'GET /projects/{id}/repository/commits': 'List commits',
          'POST /projects/{id}/repository/commits': 'Create a commit',
          'GET /projects/{id}/repository/commits/{sha}': 'Get a commit',
          'GET /projects/{id}/repository/commits/{sha}/diff': "Get a commit's diff",
          'GET /projects/{id}/repository/commits/{sha}/signature': "Verify a commit's signature",
          'POST /projects/{id}/repository/signatures': 'Verify the signatures of several commits',
        },
      },
      {
        name: 'merge-requests',
        title: 'Merge requests',
        description: 'Merge requests, their diffs, comments and reactions, merging, auto-merge and merge trains.',
        icon: 'GitPullRequest',
        operations: {
          'GET /projects/{id}/merge_requests': 'List merge requests',
          'POST /projects/{id}/merge_requests': 'Create a merge request',
          'GET /projects/{id}/merge_requests/{iid}': 'Get a merge request',
          'GET /projects/{id}/merge_requests_count': 'Count merge requests',
          'GET /projects/{id}/merge_requests/{iid}/diff': "Get a merge request's diff",
          'GET /projects/{id}/merge_requests/{iid}/code_owners': "Get a merge request's code owners",
          'GET /projects/{id}/merge_requests/{iid}/test_summary': "Get a merge request's test summary",
          'GET /projects/{id}/merge_requests/{iid}/notes': "List a merge request's comments",
          'GET /projects/{id}/merge_requests/{iid}/reactions': "List a merge request's reactions",
          'POST /projects/{id}/merge_requests/{iid}/reactions': 'React to a merge request',
          'PUT /projects/{id}/merge_requests/{iid}/labels': "Set a merge request's labels",
          'PUT /projects/{id}/merge_requests/{iid}/stack': 'Stack a merge request on another',
          'GET /projects/{id}/merge_requests/{iid}/merge_status': "Get a merge request's merge status",
          'POST /projects/{id}/merge_requests/{iid}/merge': 'Merge a merge request',
          'POST /projects/{id}/merge_requests/{iid}/auto_merge': 'Merge when checks pass',
          'POST /projects/{id}/merge_requests/{iid}/merge_train': 'Add to the merge train',
          'GET /projects/{id}/merge_trains': 'List merge trains',
        },
      },
      {
        name: 'releases',
        title: 'Releases',
        description: 'Releases and their links.',
        icon: 'Rocket',
        operations: {
          'GET /projects/{id}/releases': 'List releases',
          'POST /projects/{id}/releases': 'Create a release',
          'GET /projects/{id}/releases/{tag}': 'Get a release',
          'PUT /projects/{id}/releases/{tag}': 'Update a release',
          'DELETE /projects/{id}/releases/{tag}': 'Delete a release',
          'POST /projects/{id}/releases/{tag}/links': 'Add a release link',
          'DELETE /projects/{id}/releases/{tag}/links/{link_id}': 'Delete a release link',
        },
      },
      {
        name: 'search',
        title: 'Search',
        description: 'Search across projects, issues and merge requests, and inside code.',
        icon: 'Search',
        operations: {
          'GET /search': 'Search projects, issues and merge requests',
          'GET /search/code': 'Search code',
          'GET /search/code/languages': 'List code search languages',
        },
      },
    ],
  },
  {
    title: 'Planning',
    groups: [
      {
        name: 'issues',
        title: 'Issues',
        description: 'Issues, their comments and reactions.',
        icon: 'CircleDot',
        operations: {
          'GET /projects/{id}/issues': 'List issues',
          'POST /projects/{id}/issues': 'Create an issue',
          'GET /projects/{id}/issues/{iid}': 'Get an issue',
          'PUT /projects/{id}/issues/{iid}': 'Update an issue',
          'GET /projects/{id}/issues/{iid}/notes': "List an issue's comments",
          'POST /projects/{id}/issues/{iid}/notes': 'Comment on an issue',
          'PUT /projects/{id}/issues/{iid}/notes/{note_id}': 'Edit a comment',
          'DELETE /projects/{id}/issues/{iid}/notes/{note_id}': 'Delete a comment',
          'GET /projects/{id}/issues/{iid}/reactions': "List an issue's reactions",
          'POST /projects/{id}/issues/{iid}/reactions': 'React to an issue',
        },
      },
      {
        name: 'labels-and-milestones',
        title: 'Labels and milestones',
        description: "A project's labels and milestones.",
        icon: 'Tags',
        operations: {
          'GET /projects/{id}/labels': 'List labels',
          'POST /projects/{id}/labels': 'Create a label',
          'PUT /projects/{id}/labels/{label_id}': 'Update a label',
          'DELETE /projects/{id}/labels/{label_id}': 'Delete a label',
          'GET /projects/{id}/milestones': 'List milestones',
          'POST /projects/{id}/milestones': 'Create a milestone',
          'GET /projects/{id}/milestones/{milestone_id}': 'Get a milestone',
          'PUT /projects/{id}/milestones/{milestone_id}': 'Update a milestone',
          'DELETE /projects/{id}/milestones/{milestone_id}': 'Delete a milestone',
        },
      },
    ],
  },
  {
    title: 'CI/CD',
    groups: [
      {
        name: 'pipelines',
        title: 'Pipelines',
        description: 'Pipelines and their test reports, and the pipelines of commits and merge requests.',
        icon: 'Workflow',
        operations: {
          'GET /projects/{id}/pipelines': 'List pipelines',
          'POST /projects/{id}/pipelines': 'Run a pipeline',
          'GET /projects/{id}/pipelines/{iid}': 'Get a pipeline',
          'POST /projects/{id}/pipelines/{iid}/cancel': 'Cancel a pipeline',
          'POST /projects/{id}/pipelines/{iid}/retry': 'Retry a pipeline',
          'GET /projects/{id}/pipelines/{iid}/test_report': "Get a pipeline's test report",
          'GET /projects/{id}/pipelines/{iid}/test_cases': "List a pipeline's test cases",
          'GET /projects/{id}/merge_requests/{iid}/pipelines': "List a merge request's pipelines",
          'GET /projects/{id}/commit_statuses': 'List commit statuses',
        },
      },
      {
        name: 'jobs',
        title: 'Jobs',
        description: 'Jobs, their logs and artifacts.',
        icon: 'SquareTerminal',
        operations: {
          'GET /projects/{id}/jobs/{job_id}': 'Get a job',
          'GET /projects/{id}/jobs/{job_id}/trace': "Follow a job's log",
          'GET /projects/{id}/jobs/{job_id}/raw': "Get a job's full log",
          'POST /projects/{id}/jobs/{job_id}/retry': 'Retry a job',
          'POST /projects/{id}/jobs/{job_id}/cancel': 'Cancel a job',
          'POST /projects/{id}/jobs/{job_id}/play': 'Run a manual job',
          'GET /projects/{id}/jobs/{job_id}/artifacts': "Download a job's artifacts",
          'GET /projects/{id}/jobs/{job_id}/artifacts/tree': "Browse a job's artifacts",
          'GET /projects/{id}/jobs/{job_id}/artifacts/file': "Get a file of a job's artifacts",
        },
      },
      {
        name: 'schedules',
        title: 'Pipeline schedules',
        description: 'Pipelines that run on a schedule.',
        icon: 'CalendarClock',
        operations: {
          'GET /projects/{id}/pipeline_schedules': 'List pipeline schedules',
          'POST /projects/{id}/pipeline_schedules': 'Create a pipeline schedule',
          'PUT /projects/{id}/pipeline_schedules/{sid}': 'Update a pipeline schedule',
          'DELETE /projects/{id}/pipeline_schedules/{sid}': 'Delete a pipeline schedule',
          'POST /projects/{id}/pipeline_schedules/{sid}/play': 'Run a pipeline schedule now',
        },
      },
      {
        name: 'runners',
        title: 'Runners',
        description: 'Runners of projects and groups, and their tokens. Instance runners are in Administration.',
        icon: 'Server',
        operations: {
          'GET /projects/{id}/runners': "List a project's runners",
          'POST /projects/{id}/runners': 'Create a project runner',
          'GET /groups/{id}/runners': "List a group's runners",
          'POST /groups/{id}/runners': 'Create a group runner',
          'GET /runners/{id}': 'Get a runner',
          'PUT /runners/{id}': 'Update a runner',
          'DELETE /runners/{id}': 'Delete a runner',
          'POST /runners/{id}/reset_token': "Reset a runner's token",
        },
      },
      {
        name: 'variables',
        title: 'CI/CD variables',
        description: 'The CI/CD variables of projects and groups.',
        icon: 'Variable',
        operations: {
          'GET /projects/{id}/variables': 'List project variables',
          'POST /projects/{id}/variables': 'Set a project variable',
          'DELETE /projects/{id}/variables/{key}': 'Delete a project variable',
          'GET /groups/{id}/variables': 'List group variables',
          'POST /groups/{id}/variables': 'Set a group variable',
          'DELETE /groups/{id}/variables/{key}': 'Delete a group variable',
        },
      },
      {
        name: 'environments',
        title: 'Environments',
        description: 'Environments, and which of them are protected.',
        icon: 'Globe',
        operations: {
          'GET /projects/{id}/environments': 'List environments',
          'GET /projects/{id}/environments/{env_id}': 'Get an environment',
          'GET /projects/{id}/protected_environments': 'List protected environments',
          'POST /projects/{id}/protected_environments': 'Protect an environment',
        },
      },
      {
        name: 'ci-settings',
        title: 'CI/CD settings',
        description: "A project's CI/CD settings, and the projects whose job tokens may reach it.",
        icon: 'Settings2',
        operations: {
          'GET /projects/{id}/ci/settings': 'Get CI/CD settings',
          'PUT /projects/{id}/ci/settings': 'Update CI/CD settings',
          'GET /projects/{id}/job_token_allowlist': 'List the job token allowlist',
          'POST /projects/{id}/job_token_allowlist': 'Add to the job token allowlist',
          'DELETE /projects/{id}/job_token_allowlist/{source_id}': 'Remove from the job token allowlist',
        },
      },
      {
        name: 'registry',
        title: 'Container registry',
        description: "A project's container images, their tags, and the policy that cleans them up.",
        icon: 'Container',
        operations: {
          'GET /projects/{id}/registry': "Get a project's registry",
          'GET /projects/{id}/registry/repositories/{repository_id}/tags': 'List image tags',
          'GET /projects/{id}/registry/cleanup_policy': 'Get the cleanup policy',
          'PUT /projects/{id}/registry/cleanup_policy': 'Update the cleanup policy',
        },
      },
    ],
  },
  {
    title: 'Security and automation',
    groups: [
      {
        name: 'security',
        title: 'Security scanning',
        description: 'Findings of the security scanners, and the scanning settings of projects and groups.',
        icon: 'ShieldCheck',
        operations: {
          'GET /projects/{id}/security/findings': 'List findings',
          'GET /projects/{id}/security/findings/{finding_id}': 'Get a finding',
          'POST /projects/{id}/security/findings/{finding_id}/dismiss': 'Dismiss a finding',
          'POST /projects/{id}/security/findings/{finding_id}/reopen': 'Reopen a finding',
          'GET /projects/{id}/merge_requests/{iid}/security': "Get a merge request's findings",
          'GET /projects/{id}/security/scanning': "Get a project's scanning settings",
          'PUT /projects/{id}/security/scanning': "Update a project's scanning settings",
          'POST /projects/{id}/security/scanning/run': 'Run a scan',
          'GET /groups/{id}/security/scanning': "Get a group's scanning settings",
          'PUT /groups/{id}/security/scanning': "Update a group's scanning settings",
        },
      },
      {
        name: 'dependency-updates',
        title: 'Dependency updates',
        description: 'The built-in Renovate: settings of projects and groups, host rules and runs.',
        icon: 'RefreshCw',
        operations: {
          'GET /projects/{id}/renovate': "Get a project's Renovate settings",
          'PUT /projects/{id}/renovate': "Update a project's Renovate settings",
          'POST /projects/{id}/renovate/run': 'Run Renovate now',
          'GET /projects/{id}/renovate/host_rules': "List a project's host rules",
          'POST /projects/{id}/renovate/host_rules': 'Add a project host rule',
          'DELETE /projects/{id}/renovate/host_rules/{rule_id}': 'Delete a project host rule',
          'GET /groups/{id}/renovate': "Get a group's Renovate settings",
          'PUT /groups/{id}/renovate': "Update a group's Renovate settings",
        },
      },
      {
        name: 'ai-review',
        title: 'AI review',
        description: 'AI reviews of merge requests, and the setting that turns them on for a project.',
        icon: 'Sparkles',
        operations: {
          'GET /projects/{id}/merge_requests/{iid}/ai_review': "Get a merge request's AI review",
          'POST /projects/{id}/merge_requests/{iid}/ai_review': 'Request an AI review',
          'GET /projects/{id}/ai_review': "Get a project's AI review settings",
          'PUT /projects/{id}/ai_review': "Update a project's AI review settings",
        },
      },
    ],
  },
  {
    title: 'Account and instance',
    groups: [
      {
        name: 'users',
        title: 'Users',
        description: "Your account, keys and tokens, what is waiting for you, and people's profiles.",
        icon: 'User',
        operations: {
          'GET /user': 'Get the current user',
          'GET /user/keys': 'List your SSH keys',
          'GET /user/gpg_keys': 'List your GPG keys',
          'POST /user/gpg_keys': 'Add a GPG key',
          'GET /user/tokens': 'List your access tokens',
          'GET /user/identities': 'List your sign-in providers',
          'GET /user/work': 'Get your work',
          'GET /user/todos': 'List your to-dos',
          'GET /user/projects': 'List your projects',
          'GET /user/project_states': "Get your projects' states",
          'GET /users/{username}': "Get a user's profile",
          'GET /users/{username}/contributions': "Get a user's contributions",
        },
      },
      {
        name: 'groups',
        title: 'Groups',
        description: 'Groups and their subgroups, projects, members and storage.',
        icon: 'Users',
        operations: {
          'GET /groups': 'List top-level groups',
          'POST /groups': 'Create a group',
          'GET /groups/{id}': 'Get a group',
          'GET /groups/{id}/subgroups': 'List subgroups',
          'GET /groups/{id}/projects': "List a group's projects",
          'GET /groups/{id}/project_states': "Get a group's project states",
          'GET /groups/{id}/members': 'List group members',
          'GET /groups/{id}/storage': "Get a group's storage",
        },
      },
      {
        name: 'notifications',
        title: 'Notifications',
        description: 'Your notifications and their settings, per project and per channel, and unsubscribe links.',
        icon: 'Bell',
        operations: {
          'GET /user/notifications': 'List your notifications',
          'GET /user/notification_settings': 'Get your notification settings',
          'PUT /user/notification_settings': 'Update your notification settings',
          'GET /projects/{id}/notification_settings': "Get a project's notification settings",
          'PUT /projects/{id}/notification_settings': "Update a project's notification settings",
          'GET /user/notification_channels': 'List your notification channels',
          'PUT /user/notification_channels': 'Update a notification channel',
          'GET /unsubscribe/{user_id}/{project_id}/{sig}': 'Check an unsubscribe link',
          'POST /unsubscribe/{user_id}/{project_id}/{sig}': 'Unsubscribe',
        },
      },
      {
        name: 'imports',
        title: 'Imports',
        description: 'Importing projects from GitLab and GitHub, a dry run first.',
        icon: 'Import',
        operations: {
          'POST /imports/connect': 'Connect to a forge',
          'POST /imports/lookup': 'Look up a project',
          'POST /imports': 'Create an import',
          'POST /imports/{id}/start': 'Start an import',
          'GET /imports': 'List imports',
          'GET /imports/{id}': 'Get an import',
          'POST /imports/{id}/retry': 'Retry an import',
          'POST /imports/{id}/cancel': 'Cancel an import',
        },
      },
      {
        name: 'admin',
        title: 'Administration',
        description: 'Instance-wide settings, for administrators: runners, security scanning, Renovate and AI review.',
        icon: 'Wrench',
        operations: {
          'GET /admin/runners': 'List instance runners',
          'POST /admin/runners': 'Create an instance runner',
          'GET /admin/security/scanning': "Get the instance's scanning settings",
          'PUT /admin/security/scanning': "Update the instance's scanning settings",
          'GET /admin/renovate': "Get the instance's Renovate settings",
          'PUT /admin/renovate': "Update the instance's Renovate settings",
          'GET /admin/renovate/host_rules': 'List instance host rules',
          'POST /admin/renovate/host_rules': 'Add an instance host rule',
          'DELETE /admin/renovate/host_rules/{rule_id}': 'Delete an instance host rule',
          'GET /admin/ai_review': "Get the instance's AI review settings",
          'PUT /admin/ai_review': "Update the instance's AI review settings",
          'POST /admin/ai_review/models': "List the AI endpoint's models",
        },
      },
    ],
  },
];

export const apiGroups = apiSections.flatMap((section) => section.groups);

/** The group of an operation missing from the catalog, after its tag in `openapi.json`. */
export const groupOfTag: Record<string, string> = {
  auth: 'auth',
  user: 'users',
  groups: 'groups',
  projects: 'projects',
  repository: 'repository',
  merge_requests: 'merge-requests',
  issues: 'issues',
  releases: 'releases',
  ci: 'pipelines',
  registry: 'registry',
  security: 'security',
  renovate: 'dependency-updates',
  ai_review: 'ai-review',
  imports: 'imports',
};
