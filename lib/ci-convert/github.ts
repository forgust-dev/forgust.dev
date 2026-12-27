import { readYaml, rename, takeOrigin, writeYaml } from './document';
import {
  and,
  call,
  compare,
  conjuncts,
  context,
  type Expr,
  isBoolean,
  literal,
  mapExpr,
  momentOf,
  not,
  or,
  parseExpr,
  printExpr,
  splitTemplate,
  statusOf,
  wrap,
} from './expression';
import {
  type Conversion,
  ConvertError,
  type ConvertOptions,
  type Dict,
  inWorkspace,
  isDict,
  Notes,
  toId,
  toList,
  toStrings,
} from './shared';

/** GitHub's events, and Forgust's for the same thing. */
const events: Record<string, string> = {
  push: 'push',
  pull_request: 'merge_request',
  pull_request_target: 'merge_request',
  workflow_dispatch: 'manual',
  schedule: 'schedule',
  workflow_run: 'workflow',
};

/** What Forgust fills of the `github` context. */
const githubFields = new Set([
  'ref',
  'ref_name',
  'ref_type',
  'sha',
  'event_name',
  'repository',
  'repository_owner',
  'server_url',
  'actor',
  'triggering_actor',
  'base_ref',
  'head_ref',
  'token',
]);

/** The `github` fields a job has as variables only. */
const githubVariables = new Set([
  'action',
  'action_path',
  'api_url',
  'event_path',
  'job',
  'run_attempt',
  'run_id',
  'run_number',
  'workflow_ref',
  'workspace',
]);

/** What Forgust knows of an event, by its path in GitHub's `github.event`. */
const eventFields: Record<string, Expr> = {
  number: context('env', 'CI_MERGE_REQUEST_IID'),
  after: context('github', 'sha'),
  before: context('env', 'CI_COMMIT_BEFORE_SHA'),
  ref: context('github', 'ref'),
  'sender.login': context('github', 'actor'),
  'head_commit.id': context('github', 'sha'),
  'head_commit.message': context('env', 'CI_COMMIT_MESSAGE'),
  'release.tag_name': context('github', 'ref_name'),
  'repository.name': context('env', 'CI_PROJECT_NAME'),
  'repository.full_name': context('github', 'repository'),
  'repository.owner.login': context('github', 'repository_owner'),
  'repository.fork': literal(false),
  'pull_request.number': context('env', 'CI_MERGE_REQUEST_IID'),
  'pull_request.title': context('env', 'CI_MERGE_REQUEST_TITLE'),
  'pull_request.body': context('env', 'CI_MERGE_REQUEST_DESCRIPTION'),
  'pull_request.draft': compare(context('env', 'CI_MERGE_REQUEST_DRAFT'), '==', 'true'),
  'pull_request.user.login': context('github', 'actor'),
  'pull_request.head.sha': context('github', 'sha'),
  'pull_request.head.ref': context('github', 'head_ref'),
  'pull_request.head.repo.full_name': context('github', 'repository'),
  'pull_request.head.repo.fork': literal(false),
  'pull_request.base.ref': context('github', 'base_ref'),
  'pull_request.base.repo.full_name': context('github', 'repository'),
};

/** The inputs Forgust reads of the actions its runner does itself. The others are refused. */
const builtinInputs: Record<string, string[]> = {
  'actions/checkout': [
    'fetch-depth',
    'lfs',
    'submodules',
    'persist-credentials',
    'clean',
    'show-progress',
    'set-safe-directory',
  ],
  'actions/cache': ['key', 'path', 'restore-keys'],
  'actions/cache/restore': ['key', 'path', 'restore-keys'],
  'actions/cache/save': ['key', 'path'],
  'actions/upload-artifact': ['name', 'path', 'retention-days', 'compression-level'],
  'actions/download-artifact': ['name', 'path'],
};

/** Actions that can't work as they are, and what to do instead. */
const troubles: [RegExp, string][] = [
  [
    /^docker\/(login|setup-buildx|setup-qemu|build-push|bake)-action$/,
    'needs a Docker daemon, which jobs don’t have: build the image with a tool that needs none, such as Buildah or Kaniko',
  ],
  [
    /^(softprops\/action-gh-release|actions\/create-release|ncipollo\/release-action)$/,
    'calls GitHub’s API: use `release:` on the job',
  ],
  [
    /^github\/codeql-action\//,
    'uploads to GitHub: give SARIF files to `artifacts.reports.sast`, or turn on Forgust’s scanners',
  ],
  [
    /^codecov\/codecov-action$/,
    'finds the pull request through GitHub: `artifacts.reports.coverage` shows coverage in Forgust',
  ],
  [/^dorny\/paths-filter$/, 'reads a pull request’s files from GitHub’s API: use `paths:` on the jobs'],
  [
    /^(actions\/(github-script|labeler|stale|first-interaction|dependency-review-action|attest.*|add-to-project)|peter-evans\/.*|amannn\/action-semantic-pull-request|marocchino\/sticky-pull-request-comment|googleapis\/release-please-action|dependabot\/fetch-metadata|re-actors\/alls-green)$/,
    'calls GitHub’s API or reads its data, which Forgust doesn’t have: replace it',
  ],
];

const pagesActions = new Set(['actions/configure-pages', 'actions/deploy-pages', 'actions/upload-pages-artifact']);

/** Labels every instance maps to an image, unless its administrator changed them. */
const knownLabels = new Set(['ubuntu-latest', 'ubuntu-24.04', 'ubuntu-22.04']);

/** `actions/checkout` of `actions/checkout@v4`. */
const actionName = (step: Dict) => (typeof step.uses === 'string' ? step.uses.replace(/@.*$/, '').toLowerCase() : '');

/** Where a value is read: when the pipeline is created, or while the job runs. */
type Moment = 'creation' | 'runtime';

/** What the expressions of a job may read. */
type Scope = {
  at: string;
  /** Its variables written out, the workflow's included. */
  env: Map<string, string>;
  needs: string[];
  /** The ids of the steps before the one being read. */
  steps: Set<string>;
  /** The keys of its matrix that are true or false: strings in Forgust. */
  flags: Set<string>;
  services: Dict;
  /** The keys of its matrix. */
  matrix: Set<string>;
  /** Values known at the creation, given to runtime expressions as variables: their source, their name. */
  carried: Map<string, string>;
};

class GitHubConverter {
  readonly notes = new Notes();
  private readonly name: string;
  private readonly jobs: Dict;
  /** The inputs of a manual run, and whether each is true or false. */
  private readonly inputs = new Map<string, boolean>();
  private readonly secrets = new Set<string>();
  private readonly variables = new Set<string>();
  private readonly outputs = new Map<string, Set<string>>();
  private onTags = false;

  /** The values the workflow's `env:` gives the runner, by their expression. */
  private readonly carried = new Map<string, string>();

  constructor(
    private readonly root: Dict,
    private readonly options: ConvertOptions,
  ) {
    this.name = typeof root.name === 'string' ? root.name : 'ci';
    if (!isDict(root.jobs) || Object.keys(root.jobs).length === 0)
      throw new ConvertError('This workflow has no `jobs:`.');
    this.jobs = root.jobs;
  }

  convert() {
    const { root, notes, jobs } = this;
    if ('permissions' in root) {
      this.convertPermissions(root, 'permissions');
    }
    if ('run-name' in root) {
      delete root['run-name'];
      notes.info('run-name', 'Removed: pipelines are named after their workflow.');
    }
    this.convertEvents();

    const scope = this.scope('', {});
    if (isDict(root.env)) {
      this.rewriteAll(root.env, { ...scope, at: 'env' }, 'runtime');
      Object.assign(root.env, this.carry(scope.carried, 'env'));
      for (const [source, name] of scope.carried) this.carried.set(source, name);
    }
    this.convertConcurrency(root, { ...scope, at: 'concurrency' });
    // what a step runs in when it says nothing: GitHub's own default
    const defaults = isDict(root.defaults) ? root.defaults : {};
    const run = isDict(defaults.run) ? defaults.run : {};
    if (typeof run.shell === 'string') this.convertShell(run, 'defaults.run');

    this.dropJobs();
    for (const [id, job] of Object.entries(jobs)) {
      if (isDict(job) && isDict(job.outputs)) this.outputs.set(id, new Set(Object.keys(job.outputs)));
    }
    this.linkArtifacts();
    for (const [id, job] of Object.entries(jobs)) if (isDict(job)) this.convertJob(id, job, run);
    this.dropDownloads();

    const usesRun = Object.values(jobs).some(
      (job) => isDict(job) && toList(job.steps).some((s) => isDict(s) && 'run' in s),
    );
    if (!run.shell && usesRun) {
      defaults.run = { ...run, shell: 'bash -e {0}' };
      if (!root.defaults) insertBefore(root, 'jobs', 'defaults', defaults);
      notes.info('defaults.run.shell', 'Set to GitHub’s default: without it, Forgust runs scripts with `sh`.');
    }
    this.listSecrets();
  }

  // ---- events

  private convertEvents() {
    const { root, notes } = this;
    const given = root.on;
    const on: Dict = isDict(given) ? given : Object.fromEntries(toStrings(given).map((e) => [e, null]));
    const out: Dict = isDict(given) ? takeOrigin(given, {}) : {};

    for (const [event, value] of Object.entries(on)) {
      const at = `on.${event}`;
      const target = events[event];
      if (!target) {
        const hint =
          event === 'release'
            ? 'start it on the tag (`tag:`), or make the release with `release:` on a job'
            : event === 'workflow_call'
              ? 'reusable workflows come later'
              : 'Forgust has no such event';
        notes.todo(at, `Removed: ${hint}.`);
        continue;
      }
      const options = isDict(value) ? value : undefined;
      if (event === 'push') {
        out.push = value;
        const has = (key: string) => options !== undefined && key in options;
        const branches = has('branches') || has('branches-ignore');
        this.onTags = has('tags') || has('tags-ignore') || !branches;
        if (!branches && !has('tags') && !has('tags-ignore')) {
          out.tag = null;
          notes.info(at, 'On GitHub it takes tags too, so `tag` is added. Remove it if tags need no pipeline.');
        }
      } else if (target === 'merge_request') {
        if (options && 'types' in options && !this.convertTypes(options, at)) continue;
        if (event === 'pull_request_target') {
          notes.todo(at, 'A merge request runs the workflow of its own head, not of the target branch.');
        }
        if (isDict(out.merge_request) || 'merge_request' in out) continue;
        out[event] = value;
        rename(out, event, 'merge_request');
      } else if (target === 'manual') {
        if (options) this.convertInputs(options);
        out[event] = value;
        rename(out, event, 'manual');
      } else if (target === 'workflow') {
        if (!this.convertWorkflowRun(options, at)) continue;
        out[event] = value;
        rename(out, event, 'workflow');
      } else out[event] = value;
    }
    if (Object.keys(out).length === 0) {
      out.manual = null;
      notes.todo('on', 'None of its events exists in Forgust: it is left to **Run pipeline** (`manual`).');
    }

    const names = Object.keys(out);
    // `on: [push, merge_request]` stays a list
    root.on = !isDict(given) && names.every((n) => out[n] === null) ? (names.length === 1 ? names[0] : names) : out;
  }

  /** Returns false when none of its types exists: without them, it would start on others. */
  private convertTypes(options: Dict, at: string): boolean {
    const types: Record<string, string> = { opened: 'opened', synchronize: 'updated', reopened: 'reopened' };
    const given = toStrings(options.types);
    const kept = given.flatMap((t) => types[t] ?? []);
    const gone = given.filter((t) => !types[t]);
    if (given.length > 0 && kept.length === 0) {
      this.notes.todo(
        at,
        `Removed: it runs on ${code(gone)} only, and a merge request starts pipelines when it is opened, updated or reopened.`,
      );

      return false;
    }
    if (gone.length > 0) {
      this.notes.todo(
        `${at}.types`,
        `Removed ${code(gone)}: a merge request starts pipelines when it is opened, updated or reopened.`,
      );
    }
    if (kept.length > 0) options.types = kept;
    else delete options.types;

    return true;
  }

  /** Returns false when it can't start on the end of a workflow. */
  private convertWorkflowRun(options: Dict | undefined, at: string): options is Dict {
    const types = toStrings(options?.types);
    if (!options || toStrings(options.workflows).length === 0) {
      this.notes.todo(at, 'Removed: it names no workflow to follow (`workflows:`).');

      return false;
    }
    if (types.length > 0 && !types.includes('completed')) {
      this.notes.todo(at, `Removed: it runs on ${code(types)}, and a workflow only starts when another one ends.`);

      return false;
    }
    delete options.types;
    for (const key of ['branches', 'branches-ignore']) {
      if (!(key in options)) continue;
      this.notes.todo(`${at}.${key}`, 'Removed: test the branch in the workflow’s `if:`, with `github.ref_name`.');
      delete options[key];
    }
    if (this.followsSuccess()) {
      options.conclusions = ['success'];
      this.notes.info(at, 'The test of `github.event.workflow_run.conclusion` is written as `conclusions:`.');
    } else {
      this.notes.todo(
        at,
        'It starts however the other workflow ended: for a success only, add `conclusions: [success]`.',
      );
    }
    this.notes.todo(
      at,
      'It runs on the commit of the workflow it follows, with the file of that commit, not on the default branch.',
    );

    return true;
  }

  /**
   * Whether nothing runs unless the workflow it follows succeeded, as each first job's `if:` says: that
   * test is then taken away. Only when it has no other event, for which the test is false on GitHub.
   */
  private followsSuccess(): boolean {
    const on = this.root.on;
    if (!isDict(on) || Object.keys(on).length !== 1) return false;
    const test =
      /^\s*(\$\{\{)?\s*github\.event\.workflow_run\.conclusion\s*==\s*'success'\s*(?:&&\s*([^|]+?)\s*)?(\}\})?\s*$/;
    const jobs = Object.values(isDict(this.root.jobs) ? this.root.jobs : {}).filter(isDict);
    const first = jobs.filter((job) => !job.needs);
    if (first.length === 0 || !first.every((job) => typeof job.if === 'string' && test.test(job.if))) return false;
    for (const job of first) {
      const rest = test.exec(String(job.if))?.[2];
      if (rest) job.if = rest;
      else delete job.if;
    }

    return true;
  }

  private convertInputs(options: Dict) {
    for (const [name, input] of Object.entries(isDict(options.inputs) ? options.inputs : {})) {
      if (!isDict(input)) continue;
      this.inputs.set(name, input.type === 'boolean');
      if (input.type === 'environment') {
        input.type = 'string';
        this.notes.info(`on.workflow_dispatch.inputs.${name}`, 'An `environment` input is a `string`.');
      }
      delete input.deprecationMessage;
      // an empty default says nothing, and isn't one of a choice's options
      if (input.default === '' || input.default === null) delete input.default;
    }
    for (const name of Object.keys(isDict(options.inputs) ? options.inputs : {})) {
      if (!this.inputs.has(name)) this.inputs.set(name, false);
    }
  }

  // ---- expressions

  private scope(at: string, job: Dict): Scope {
    const env = new Map<string, string>();
    for (const from of [this.root.env, job.env]) {
      for (const [key, value] of Object.entries(isDict(from) ? from : {})) {
        if (typeof value === 'object' || String(value).includes('${{')) env.delete(key);
        else env.set(key, String(value));
      }
    }

    return {
      at,
      env,
      needs: toStrings(job.needs),
      steps: new Set(),
      flags: new Set(),
      matrix: new Set(),
      services: isDict(job.services) ? job.services : {},
      carried: new Map(this.carried),
    };
  }

  /** What Forgust has for a value of GitHub's contexts. */
  private readContext(path: string[], scope: Scope, moment: Moment): Expr {
    const [root, name, ...rest] = path;
    const same = context(...path);
    const missing = (why: string) => {
      this.notes.todo(scope.at, `\`${printExpr(same)}\` ${why}: it reads as empty.`);

      return literal('');
    };

    if (root === 'github') {
      if (name === 'workflow') return literal(this.name);
      if (name === 'event') {
        if (rest[0] === 'inputs' && rest[1]) return this.readContext(['inputs', rest[1]], scope, moment);
        if (rest.join('.') === 'repository.default_branch') return literal(this.options.defaultBranch);
        const known = eventFields[rest.join('.')];

        return known ?? missing('isn’t known to Forgust');
      }
      if (githubFields.has(name)) return same;
      if (githubVariables.has(name)) return context('env', `GITHUB_${name.toUpperCase()}`);

      return missing('isn’t known to Forgust');
    }
    if (root === 'inputs') return this.inputs.has(name) ? same : missing('is no input of a manual run');
    if (root === 'env') {
      const value = scope.env.get(name);

      return moment === 'creation' && value !== undefined ? literal(value) : same;
    }
    if (root === 'matrix' && !scope.matrix.has(name)) return missing('isn’t in the matrix of this job');
    if (root === 'secrets') {
      if (name !== 'GITHUB_TOKEN') this.secrets.add(name);
    } else if (root === 'vars') this.variables.add(name);
    else if (root === 'strategy') {
      if (name === 'job-index') return context('env', 'CI_NODE_INDEX');
      if (name === 'job-total') return context('env', 'CI_NODE_TOTAL');

      return missing('has no equivalent');
    } else if (root === 'runner') {
      if (name === 'tool_cache') return context('env', 'RUNNER_TOOL_CACHE');
      if (!['os', 'arch', 'temp'].includes(name)) return missing('has no equivalent');
    } else if (root === 'job') {
      // a service is reached on its own port
      if (name === 'services' && rest[1] === 'ports' && rest[2]) return literal(rest[2]);
      if (name !== 'status') return missing('has no equivalent');
    } else if (root === 'steps') {
      if (!scope.steps.has(name)) return missing('is read from a step that isn’t there');
    } else if (root === 'needs' && name !== '*' && name !== undefined) {
      if (!scope.needs.includes(name)) return missing('is read from a job this one doesn’t need');
      if (rest[0] === 'outputs' && !this.outputs.get(name)?.has(rest[1])) return missing('is no output of that job');
    }

    return same;
  }

  private isFlag(e: Expr, scope: Scope): boolean {
    if (e.type !== 'context' || e.path.length !== 2) return false;

    return e.path[0] === 'inputs'
      ? this.inputs.get(e.path[1]) === true
      : e.path[0] === 'matrix' && scope.flags.has(e.path[1]);
  }

  /** Inputs and matrix values are strings: `false` would count as true. */
  private testFlags(e: Expr, scope: Scope, tested: boolean): Expr {
    if (tested && this.isFlag(e, scope)) return compare(e, '==', 'true');
    if (e.type === 'not') return { ...e, a: this.testFlags(e.a, scope, true) };
    if (e.type === 'and' || e.type === 'or') {
      return { ...e, a: this.testFlags(e.a, scope, true), b: this.testFlags(e.b, scope, tested) };
    }

    return e;
  }

  /** `e` in Forgust's terms. */
  private rewrite(e: Expr, scope: Scope, moment: Moment, tested: boolean): Expr {
    const eventName = (x: Expr) => x.type === 'context' && x.path.join('.') === 'github.event_name';
    const eventIs = (name: string): Expr => {
      if (name === 'push' && this.onTags) {
        return or(
          compare(context('github', 'event_name'), '==', 'push'),
          compare(context('github', 'event_name'), '==', 'tag'),
        );
      }

      return events[name] ? compare(context('github', 'event_name'), '==', events[name]) : literal(false);
    };
    const jsonList = (x: Expr): Expr[] | undefined => {
      if (x.type !== 'call' || x.name.toLowerCase() !== 'fromjson') return undefined;
      const [arg] = x.args;
      if (arg?.type !== 'literal' || typeof arg.value !== 'string') return undefined;
      try {
        const list: unknown = JSON.parse(arg.value);

        return Array.isArray(list) ? list.map((v) => literal(v)) : undefined;
      } catch {
        return undefined;
      }
    };

    // `contains()` of a list written out, as comparisons
    const listed = mapExpr(e, (x) => {
      const [first, second] = x.type === 'call' && x.name.toLowerCase() === 'contains' ? x.args : [];
      if (!first || !second) return x;
      const values = jsonList(first);
      if (values) return values.map((v) => compare(second, '==', v)).reduce(or, literal(false));
      if (first.type === 'context' && first.path.join('.') === 'needs.*.result') {
        return scope.needs
          .map((id) => compare(context('needs', id, 'result'), '==', second))
          .reduce(or, literal(false));
      }

      return x;
    });
    const changed = mapExpr(listed, (x) => {
      if (x.type === 'context') return this.readContext(x.path, scope, moment);
      if (x.type === 'compare') {
        const [a, b] = x.b.type === 'literal' ? [x.a, x.b] : [x.b, x.a];
        if (b.type !== 'literal') {
          // a merge request comes from the project itself: both its repositories are this one
          return printExpr(x.a) === printExpr(x.b) && ['==', '!='].includes(x.op) ? literal(x.op === '==') : x;
        }
        if (a.type === 'literal' && (x.op === '==' || x.op === '!=')) {
          const equal = String(a.value ?? '').toLowerCase() === String(b.value ?? '').toLowerCase();

          return literal(equal === (x.op === '=='));
        }
        if (eventName(a) && (x.op === '==' || x.op === '!=')) {
          const is = eventIs(String(b.value));

          return x.op === '==' ? is : is.type === 'or' ? and(not(is.a), not(is.b)) : not(is);
        }
        if (this.isFlag(a, scope) && typeof b.value === 'boolean') return { ...x, a, b: literal(String(b.value)) };

        return x;
      }
      if (x.type === 'and') return and(x.a, x.b);
      if (x.type === 'or') return x.a.type === 'literal' && x.a.value === '' ? x.b : or(x.a, x.b);
      if (x.type !== 'call') return x;

      const name = x.name.toLowerCase();
      const [first, second] = x.args;
      if (name === 'startswith' && first?.type === 'context' && second?.type === 'literal') {
        if (eventName(first) && String(second.value).startsWith('pull_request')) return eventIs('pull_request');
        if (first.path.join('.') === 'github.ref' && String(second.value).startsWith('refs/pull/'))
          return eventIs('pull_request');
      }
      if (['tojson', 'fromjson', 'hashfiles'].includes(name) || !supported.has(name)) {
        this.notes.todo(scope.at, `\`${x.name}()\` isn’t available in Forgust’s expressions here: it reads as empty.`);

        return literal('');
      }

      return x;
    });
    const starred = mapExpr(changed, (x) => {
      if (x.type !== 'context' || !x.path.includes('*')) return x;
      this.notes.todo(scope.at, `\`${printExpr(x)}\`: \`.*\` filters aren’t available in Forgust: it reads as empty.`);

      return literal('');
    });

    return this.testFlags(starred, scope, tested);
  }

  /** `e` without its parts known at the pipeline's creation, which become variables of the job. */
  private split(e: Expr, scope: Scope, tested: boolean): Expr {
    if (momentOf(e) === 'any') return e;
    if (momentOf(e) === 'creation') {
      const text = e.type === 'context' || (e.type === 'call' && !isBoolean(e));
      if (isBoolean(e) || text) {
        const source = printExpr(e);
        const base = isBoolean(e) ? 'IF' : 'VALUE';
        let name = scope.carried.get(source);
        for (let n = 1; !name; n++) {
          const free = `${base}_${n}`;
          if (![...scope.carried.values()].includes(free) && !scope.env.has(free)) name = free;
        }
        scope.carried.set(source, name);
        const value = context('env', name);

        return isBoolean(e) ? compare(value, '==', 'true') : value;
      }
    }
    switch (e.type) {
      case 'not':
        return not(this.split(e.a, scope, true));
      case 'and':
      case 'or':
        return { ...e, a: this.split(e.a, scope, true), b: this.split(e.b, scope, tested) };
      case 'compare':
        return { ...e, a: this.split(e.a, scope, false), b: this.split(e.b, scope, false) };
      case 'call':
        return { ...e, args: e.args.map((a) => this.split(a, scope, false)) };
      default:
        return e;
    }
  }

  /** A text with its expressions rewritten; undefined when one can't be known at that moment. */
  private text(value: string, scope: Scope, moment: Moment): string | undefined {
    let known = true;
    const out = splitTemplate(value).map((part) => {
      if ('text' in part) return part.text;
      try {
        const before = parseExpr(part.source);
        let e = this.rewrite(before, scope, moment, false);
        if (momentOf(e) === 'mixed') e = this.split(e, scope, false);
        if (moment === 'creation' && momentOf(e) === 'runtime') known = false;
        if (e.type === 'literal') return e.value === null ? '' : String(e.value);

        return wrap(printExpr(e) === printExpr(before) ? part.source : printExpr(e));
      } catch (error) {
        this.notes.todo(scope.at, `\`${wrap(part.source)}\` can’t be converted: ${(error as Error).message}.`);

        return wrap(part.source);
      }
    });

    return known ? out.join('') : undefined;
  }

  /** Rewrites every text of a mapping, in place. */
  private rewriteAll(map: Dict, scope: Scope, moment: Moment) {
    for (const [key, value] of Object.entries(map)) {
      if (typeof value === 'string')
        map[key] = this.text(value, { ...scope, at: `${scope.at}.${key}` }, moment) ?? value;
      else if (isDict(value)) this.rewriteAll(value, { ...scope, at: `${scope.at}.${key}` }, moment);
      else if (Array.isArray(value)) {
        value.forEach((item, i) => {
          if (typeof item === 'string') value[i] = this.text(item, scope, moment) ?? item;
        });
      }
    }
  }

  /** A text decided when the pipeline is created: removed when it can't be. */
  private fixed(map: Dict, key: string, scope: Scope): boolean {
    const value = map[key];
    if (typeof value !== 'string') return true;
    const at = `${scope.at}.${key}`;
    const text = this.text(value, { ...scope, at }, 'creation');
    if (text !== undefined) {
      if (text.trim()) map[key] = text;
      else delete map[key];

      return true;
    }
    delete map[key];
    this.notes.todo(
      at,
      `Removed: \`${value}\` is only known while the job runs, and Forgust decides this when the pipeline is created.`,
    );

    return false;
  }

  private condition(value: unknown, scope: Scope, moment: Moment): Expr | undefined {
    if (typeof value === 'boolean') return literal(value);
    const source = String(value).trim();
    const parts = splitTemplate(source);
    const only = parts.length === 1 && 'source' in parts[0] ? parts[0].source : source;
    try {
      return this.rewrite(parseExpr(only), scope, moment, true);
    } catch (error) {
      this.notes.todo(scope.at, `This condition can’t be converted: ${(error as Error).message}.`);

      return undefined;
    }
  }

  // ---- the jobs

  /** The jobs Forgust has nothing to do for, and those it can't run. */
  private dropJobs() {
    const { jobs, notes } = this;
    const dropped = new Set<string>();
    for (const [id, job] of Object.entries(jobs)) {
      if (!isDict(job)) continue;
      const at = `jobs.${id}`;
      if (typeof job.uses === 'string') {
        notes.todo(
          at,
          `Removed: it calls the reusable workflow \`${job.uses}\`, which Forgust doesn’t run yet. Copy its jobs here.`,
        );
        dropped.add(id);
        continue;
      }
      if (!Array.isArray(job.steps)) continue;
      const upload = job.steps.find((s) => isDict(s) && actionName(s) === 'actions/upload-pages-artifact');
      const steps = job.steps.filter((s) => !isDict(s) || !pagesActions.has(actionName(s)));
      if (steps.length === job.steps.length) continue;
      if (isDict(upload)) {
        const path = isDict(upload.with) && typeof upload.with.path === 'string' ? upload.with.path : '_site';
        job.pages = { publish: path.replace(/^\.\//, '').replace(/\/$/, '') };
        notes.info(at, '`pages:` publishes the site, on the default branch: GitHub’s Pages actions are gone.');
      }
      job.steps = takeOrigin(job.steps, steps);
      if (steps.length === 0) dropped.add(id);
    }
    if (dropped.size === Object.keys(jobs).length) {
      throw new ConvertError('This workflow only calls reusable workflows, which Forgust doesn’t run yet.');
    }
    for (const id of dropped) delete jobs[id];
    for (const [id, job] of Object.entries(jobs)) {
      if (!isDict(job) || !('needs' in job)) continue;
      const needs = toStrings(job.needs);
      const kept = needs.filter((n) => !dropped.has(n));
      if (kept.length === needs.length) continue;
      if (kept.length > 0) job.needs = kept;
      else delete job.needs;
      notes.info(`jobs.${id}.needs`, 'No longer needs the jobs that were removed.');
    }
  }

  /** A job downloads the artifacts of those it needs only: adds the ones it got through another. */
  private linkArtifacts() {
    const uploads: { id: string; pattern: RegExp }[] = [];
    const inputs = (s: Dict) => (isDict(s.with) ? s.with : {});
    const each = (visit: (id: string, job: Dict, step: Dict) => void, action: string) => {
      for (const [id, job] of Object.entries(this.jobs)) {
        if (!isDict(job)) continue;
        for (const step of toList(job.steps)) if (isDict(step) && actionName(step) === action) visit(id, job, step);
      }
    };
    each((id, _, step) => {
      const name = String(inputs(step).name ?? 'artifact');
      uploads.push({ id, pattern: namePattern(name) });
    }, 'actions/upload-artifact');
    each((id, job, step) => {
      const name = inputs(step).name;
      const from = uploads
        .filter((u) => u.id !== id && (name === undefined || u.pattern.test(String(name))))
        .map((u) => u.id);
      const needs = toStrings(job.needs);
      if (from.length === 0 || from.some((f) => needs.includes(f))) return;
      if (name === undefined && needs.length > 0) return;
      job.needs = [...needs, ...new Set(from)];
      this.notes.info(
        `jobs.${id}.needs`,
        `Needs ${code([...new Set(from)])} too: a job gets the artifacts of the jobs it needs only.`,
      );
    }, 'actions/download-artifact');
  }

  private convertJob(id: string, job: Dict, defaultRun: Dict) {
    const { notes } = this;
    const at = `jobs.${id}`;
    const scope = this.scope(at, job);

    this.convertPermissions(job, `${at}.permissions`);
    this.convertMatrix(job, scope);
    if ('container' in job) this.convertContainer(job, at);
    this.convertRunsOn(job, scope);
    if (isDict(job.services)) this.convertServices(job, scope);
    if ('continue-on-error' in job) {
      if (typeof job['continue-on-error'] === 'boolean') rename(job, 'continue-on-error', 'allow-failure');
      else {
        delete job['continue-on-error'];
        notes.todo(`${at}.continue-on-error`, 'Removed: `allow-failure:` is `true` or `false`, never an expression.');
      }
    }
    this.fixedNumber(job, 'timeout-minutes', at);
    this.fixed(job, 'name', scope);
    this.convertConcurrency(job, { ...scope, at: `${at}.concurrency` });
    this.convertEnvironment(job, scope);
    if (isDict(job.env)) this.rewriteAll(job.env, { ...scope, at: `${at}.env` }, 'runtime');

    const run = isDict(job.defaults) && isDict(job.defaults.run) ? job.defaults.run : {};
    if ('defaults' in job) {
      delete job.defaults;
      notes.info(`${at}.defaults`, 'Written on each step: only the workflow has `defaults:`.');
    }
    // GitHub falls back to `sh` in an image without bash
    if (!run.shell && !defaultRun.shell && /alpine|busybox/.test(JSON.stringify(job.image ?? ''))) run.shell = 'sh';

    const everyStep = 'if' in job ? this.convertCondition(job, scope) : undefined;
    this.convertSteps(job, scope, run, everyStep);
    if (isDict(job.outputs)) this.rewriteAll(job.outputs, { ...scope, at: `${at}.outputs` }, 'runtime');

    const carried = this.carry(
      new Map([...scope.carried].filter(([source]) => !this.carried.has(source))),
      `${at}.env`,
    );
    if (Object.keys(carried).length === 0) return;
    if (isDict(job.env)) Object.assign(job.env, carried);
    else insertBefore(job, 'steps', 'env', carried);
  }

  /** The variables that give the runner what is known at the creation. */
  private carry(carried: Map<string, string>, at: string): Dict {
    if (carried.size > 0) {
      this.notes.info(
        at,
        `${code([...carried.values()])}: values known when the pipeline is created, which an expression evaluated by the runner reads through a variable.`,
      );
    }

    return Object.fromEntries([...carried].map(([source, name]) => [name, wrap(source)]));
  }

  private convertPermissions(job: Dict, at: string) {
    if (!('permissions' in job)) return;
    const token = isDict(job.permissions) && job.permissions['id-token'] === 'write' && !('pages' in job.permissions);
    delete job.permissions;
    if (token)
      this.notes.todo(at, 'For an OIDC token, name it and its audience in `id-tokens:`: `{ TOKEN: { aud: … } }`.');
    else this.notes.info(at, 'Removed: the rights of a job’s token are fixed.');
  }

  private convertMatrix(job: Dict, scope: Scope) {
    const { notes } = this;
    if (!('strategy' in job)) return;
    const at = `${scope.at}.strategy`;
    const strategy = isDict(job.strategy) ? job.strategy : {};
    if ('max-parallel' in strategy)
      notes.info(`${at}.max-parallel`, 'Removed: as many jobs of a matrix run at once as the runners take.');
    let { matrix } = strategy;
    if (typeof matrix === 'string') {
      // `fromJSON('{ … }')`: written out after all
      const json = /^\$\{\{\s*fromJSON\('(.*)'\)\s*\}\}$/is.exec(matrix.trim())?.[1];
      try {
        matrix = json ? JSON.parse(json) : matrix;
      } catch {
        // left as it is, and said below
      }
    }
    if (!isDict(matrix)) {
      delete job.strategy;
      if (matrix !== undefined)
        notes.todo(
          `${at}.matrix`,
          `Removed: \`${String(matrix)}\` is computed, and Forgust’s matrices are written out.`,
        );

      return;
    }

    const axes: Dict = {};
    for (const [key, values] of Object.entries(matrix)) {
      const scalars =
        Array.isArray(values) && values.every((v) => v !== null && typeof v !== 'object' && !String(v).includes('${{'));
      if (key === 'include' || key === 'exclude') {
        const entries = toList(values).filter(isDict);
        if (!Array.isArray(values))
          notes.todo(`${at}.matrix.${key}`, 'Removed: it is computed, and Forgust’s matrices are written out.');
        for (const entry of entries) {
          for (const [k, v] of Object.entries(entry)) {
            if (v === null) entry[k] = '';
            else if (typeof v === 'object') {
              delete entry[k];
              notes.todo(`${at}.matrix.${key}`, `Removed \`${k}\`: a matrix value is a string, a number or a boolean.`);
            } else if (typeof v === 'boolean') scope.flags.add(k);
          }
        }
        if (Array.isArray(values) && entries.length > 0) continue;
        delete matrix[key];
      } else if (!scalars || values.length === 0) {
        delete matrix[key];
        notes.todo(`${at}.matrix.${key}`, 'Removed: an axis is a list of strings, numbers or booleans, written out.');
      } else {
        axes[key] = values;
        if (values.some((v) => typeof v === 'boolean')) scope.flags.add(key);
      }
    }
    rename(job, 'strategy', 'matrix', matrix);
    if (Object.keys(matrix).length === 0) delete job.matrix;
    else {
      this.fillMatrix(job, matrix, axes, at);
      for (const key of [...Object.keys(axes), ...toList(matrix.include).filter(isDict).flatMap(Object.keys)])
        scope.matrix.add(key);
      this.failFast(matrix, strategy['fail-fast'], `${at}.fail-fast`);
    }
  }

  /** On unless told otherwise on GitHub, off in Forgust: written out. After the axes, which it sits beside. */
  private failFast(matrix: Dict, given: unknown, at: string) {
    if (given === false) return;
    if (given === undefined || given === null || given === true) {
      matrix['fail-fast'] = true;
      if (given !== true) this.notes.info(at, 'Written out: it is on by default on GitHub, and off in Forgust.');

      return;
    }
    this.notes.todo(at, `Removed: it is \`true\` or \`false\`, not \`${String(given)}\`. Without it, it is off.`);
  }

  /** A matrix value some of the jobs lack is empty on GitHub, and an error in Forgust: gives it to them. */
  private fillMatrix(job: Dict, matrix: Dict, axes: Dict, at: string) {
    const read = new Set([...JSON.stringify(job).matchAll(/\bmatrix\.([\w-]+)/g)].map((m) => m[1]));
    let combos: Dict[] = Object.keys(axes).length > 0 ? [{}] : [];
    for (const [key, values] of Object.entries(axes)) {
      combos = combos.flatMap((c) => (values as unknown[]).map((v) => ({ ...c, [key]: v })));
      if (combos.length > 256) return;
    }
    const alone: Dict[] = [];
    for (const entry of toList(matrix.include).filter(isDict)) {
      const fits = combos.filter((c) =>
        Object.keys(entry).every((k) => !(k in axes) || String(c[k]) === String(entry[k])),
      );
      for (const c of fits) Object.assign(c, { ...entry });
      if (fits.length === 0) alone.push(entry);
    }
    for (const key of read) {
      const missing = [...combos, ...alone].filter((c) => !(key in c));
      if (missing.length === 0) continue;
      for (const entry of alone) if (!(key in entry)) entry[key] = '';
      if (combos.some((c) => !(key in c))) matrix.include = [{ [key]: '' }, ...toList(matrix.include)];
      this.notes.info(`${at}.matrix`, `\`${key}\` is empty in the jobs that had no value for it: Forgust wants one.`);
    }
  }

  private convertContainer(job: Dict, at: string) {
    const { container } = job;
    if (!isDict(container)) {
      rename(job, 'container', 'image');

      return;
    }
    if (isDict(container.env)) job.env = { ...container.env, ...(isDict(job.env) ? job.env : {}) };
    const gone = Object.keys(container).filter((k) => k !== 'image' && k !== 'env');
    if (gone.length > 0) {
      const login = gone.includes('credentials')
        ? ' For a private registry, make a CI variable `DOCKER_AUTH_CONFIG`.'
        : '';
      this.notes.todo(
        `${at}.container`,
        `Removed ${code(gone)}: a job’s image has a name, an entrypoint, a pull policy and a platform only.${login}`,
      );
    }
    rename(job, 'container', 'image', container.image);
  }

  private convertRunsOn(job: Dict, scope: Scope) {
    const { notes } = this;
    const at = `${scope.at}.runs-on`;
    const given = job['runs-on'];
    if (isDict(given)) job['runs-on'] = toStrings(given.labels);
    if (isDict(given) && 'group' in given)
      notes.todo(at, 'Removed the runner group: a job picks its runners by their tags.');
    if ('image' in job) this.fixed(job, 'image', scope);

    const read = (label: string) => this.text(label, { ...scope, at }, 'creation') ?? label;
    const labels = toStrings(job['runs-on']).map(read);
    this.dropForeign(job, labels, at);
    // the labels behind `${{ matrix.os }}`
    const values = labels.flatMap((label) => {
      const key = /^\$\{\{\s*matrix\.([\w-]+)\s*\}\}$/.exec(label)?.[1];
      if (!key) return label;
      const matrix = isDict(job.matrix) ? job.matrix : {};

      return [
        ...toStrings(matrix[key]),
        ...toList(matrix.include).flatMap((i) => (isDict(i) && key in i ? String(i[key]) : [])),
      ];
    });

    const foreign = values.filter((l) => /^(windows|macos)/i.test(l));
    if (foreign.length > 0)
      notes.todo(at, `${code([...new Set(foreign)])}: runners are Linux machines. Remove this job, or cross-compile.`);
    const others = values.filter((l) => /^ubuntu-/.test(l) && !knownLabels.has(l));
    if (others.length > 0) {
      notes.todo(
        at,
        `${code([...new Set(others)])}: not among the labels an instance maps to an image by default (\`ci.runs_on_images\`).`,
      );
    }
    if (values.some((l) => l === 'self-hosted')) {
      notes.todo(at, 'These labels are now runner tags: use those your runners have.');
    }
    const hosted = values.some((l) => /^ubuntu-/.test(l));

    if ('image' in job) {
      // next to an image, a label is a tag a runner must have
      const tags = labels.filter((l) => !/^ubuntu-/.test(l) && !(l.includes('matrix.') && hosted));
      if (tags.length > 0) job['runs-on'] = tags;
      else delete job['runs-on'];

      return;
    }
    if (labels.length > 0)
      job['runs-on'] = Array.isArray(job['runs-on']) ? takeOrigin(job['runs-on'], labels) : labels[0];
    if (hosted) {
      notes.info(
        'runs-on',
        '`ubuntu-*` labels stand for a plain image with compilers and git, without the tools GitHub preinstalls: add `setup-*` actions, or set `image:`.',
      );
    }
  }

  /** Takes the machines Forgust has no runner for out of a matrix, when some are left. */
  private dropForeign(job: Dict, labels: string[], at: string) {
    const foreign = (value: unknown) => /^(windows|macos)/i.test(String(value));
    const key = /^\$\{\{\s*matrix\.([\w-]+)\s*\}\}$/.exec(labels[0] ?? '')?.[1];
    if (!key || !isDict(job.matrix)) return;
    const { matrix } = job;
    const axis = toList(matrix[key]);
    const include = toList(matrix.include).filter(isDict);
    const gone = [...new Set([...axis, ...include.map((i) => i[key])].filter((v) => v !== undefined && foreign(v)))];
    const left = [...axis, ...include.map((i) => i[key] ?? '')].filter((v) => v !== '' && !foreign(v));
    if (gone.length === 0 || left.length === 0) return;
    const keep = axis.filter((v) => !foreign(v));
    if (keep.length > 0) matrix[key] = keep;
    else delete matrix[key];
    for (const list of ['include', 'exclude']) {
      const entries = toList(matrix[list]).filter((i) => !isDict(i) || !foreign(i[key] ?? ''));
      if (entries.length > 0) matrix[list] = Array.isArray(matrix[list]) ? takeOrigin(matrix[list], entries) : entries;
      else delete matrix[list];
    }
    this.notes.todo(at, `Removed ${code(gone.map(String))} from the matrix: runners are Linux machines.`);
  }

  private convertServices(job: Dict, scope: Scope) {
    const { notes } = this;
    const services = job.services as Dict;
    /** The address a service had, and its new one. */
    const moved: [RegExp, string][] = [];
    for (const [key, given] of Object.entries(services)) {
      const at = `${scope.at}.services.${key}`;
      const service = isDict(given) ? given : {};
      const host = key.replaceAll('_', '-');
      if (host !== key) {
        rename(services, key, host);
        notes.todo(
          at,
          `Renamed \`${host}\`: a service’s name is its host name, without \`_\`. Change it where the job reaches it.`,
        );
      }
      const gone = ['volumes', 'credentials'].filter((k) => k in service);
      for (const k of gone) delete service[k];
      if (gone.length > 0) notes.todo(at, `Removed ${code(gone)}: a service has none.`);
      if (typeof service.options === 'string') {
        const health = service.options.match(/--health-[\w-]+(?:=|\s+)(?:"(?:\\.|[^"\\])*"|'[^']*'|[^\s"']+)+/g) ?? [];
        const left = health.reduce((text, o) => text.replace(o, ''), service.options).trim();
        if (left)
          notes.todo(
            `${at}.options`,
            `Removed \`${left.replace(/\s+/g, ' ')}\`: only the \`--health-*\` options are read.`,
          );
        if (health.some((o) => o.startsWith('--health-cmd'))) {
          if (left) service.options = health.join(' ');
        } else delete service.options;
      }
      for (const port of toStrings(service.ports)) {
        const [, from, to] = /^(?:(\d+):)?(\d+)/.exec(port) ?? [];
        if (to)
          moved.push([
            new RegExp(`(?<![\\w.-])(?:localhost|127\\.0\\.0\\.1):${from ?? to}(?!\\d)`, 'g'),
            `${host}:${to}`,
          ]);
      }
      if (isDict(service.env)) this.rewriteAll(service.env, { ...scope, at: `${at}.env` }, 'creation');
      this.fixed(service, 'image', { ...scope, at });
      if (JSON.stringify(service.env ?? '').includes('${{ secrets.')) {
        notes.todo(
          `${at}.env`,
          'A service can’t read `secrets`: its variables are decided when the pipeline is created.',
        );
      }
    }

    // a job runs in a container on Forgust, and reaches a service by its name
    let changed = false;
    const move = (value: unknown): unknown => {
      if (typeof value === 'string') {
        const text = moved.reduce((t, [from, to]) => t.replace(from, to), value);
        if (text !== value) changed = true;

        return text;
      }
      if (Array.isArray(value)) for (const [i, v] of value.entries()) value[i] = move(v);
      else if (isDict(value)) for (const [k, v] of Object.entries(value)) if (k !== 'services') value[k] = move(v);

      return value;
    };
    move(job);
    const where = `${scope.at}.services`;
    if (changed) notes.info(where, 'A service answers at its name, not at `localhost`: its addresses are changed.');
    if (/\b(localhost|127\.0\.0\.1)\b/.test(JSON.stringify({ env: job.env, steps: job.steps, all: this.root.env }))) {
      notes.todo(
        where,
        `\`localhost\` is still written in this job: a service answers at its name (${code(Object.keys(services))}).`,
      );
    }
  }

  private convertConcurrency(map: Dict, scope: Scope) {
    const { concurrency } = map;
    if (concurrency === undefined) return;
    if (!isDict(concurrency)) {
      this.fixed(map, 'concurrency', scope);

      return;
    }
    this.fixed(concurrency, 'group', scope);
    const cancel = concurrency['cancel-in-progress'];
    if (typeof cancel === 'string') {
      // the event that cancels, if that is what it says: the others are left to finish
      concurrency['cancel-in-progress'] = false;
      this.notes.todo(
        scope.at,
        `\`cancel-in-progress\` is \`true\` or \`false\`, not \`${cancel}\`: it is \`false\`, choose.`,
      );
    }
    if (!concurrency.group) delete map.concurrency;
  }

  private convertEnvironment(job: Dict, scope: Scope) {
    const { environment } = job;
    if (typeof environment === 'string') this.fixed(job, 'environment', scope);
    else if (isDict(environment)) {
      const at = { ...scope, at: `${scope.at}.environment` };
      if (!this.fixed(environment, 'name', at)) delete job.environment;
      else this.fixed(environment, 'url', at);
      delete environment.deployment;
    }
    // GitHub's own environment for its Pages
    if ('pages' in job && JSON.stringify(environment ?? '').includes('github-pages')) delete job.environment;
  }

  /** What a status call of a job's `if:` says, from the results of the jobs it needs. */
  private outcome(status: string, needs: string[]): Expr {
    const is = (result: string) => needs.map((id) => compare(context('needs', id, 'result'), '==', result));
    if (status === 'always') return literal(true);

    return status === 'success'
      ? is('success').reduce(and, literal(true))
      : is(status === 'failure' ? 'failure' : 'cancelled').reduce(or, literal(false));
  }

  /** A job's `if:`, decided at the creation in Forgust. Returns what its steps must check instead. */
  private convertCondition(job: Dict, scope: Scope): Expr | undefined {
    const { notes } = this;
    const at = `${scope.at}.if`;
    const e = this.condition(job.if, { ...scope, at }, 'creation');
    if (!e) return undefined;
    let known: Expr = literal(true);
    let later: Expr = literal(true);
    let succeeded = false;
    for (const part of conjuncts(e)) {
      const status = statusOf(part);
      const negated = part.type === 'not' ? statusOf(part.a) : undefined;
      if (status === 'always' || negated === 'cancelled') job.when ??= 'always';
      else if (status === 'failure') job.when = 'on_failure';
      else if (status === 'success') succeeded = true;
      else if (negated === 'failure') {
        // also after jobs that were left out
        job.needs = scope.needs.map((id) => ({ job: id, optional: true }));
      } else {
        const any = disjuncts(part).map(statusOf);
        if (any.includes('always') || (any.includes('success') && any.includes('failure'))) {
          job.when ??= 'always';
          continue;
        }
        if (any.every((s) => s === 'failure' || s === 'cancelled')) {
          job.when = 'on_failure';
          continue;
        }
        // in a step these calls are about the steps before it: read from the jobs it needs instead
        const rest = mapExpr(part, (x) => {
          const called = statusOf(x);

          return called ? this.outcome(called, scope.needs) : x;
        });
        if (printExpr(rest) !== printExpr(part)) job.when ??= 'always';
        if (momentOf(rest) === 'any' || momentOf(rest) === 'creation') known = and(known, rest);
        else later = and(later, rest);
      }
    }
    if (succeeded && job.when === 'always') delete job.when;
    // `!failure() && !cancelled()`: neither always, nor after a failure
    if (job.when === 'always' && toList(job.needs).some(isDict)) delete job.when;

    const source = printExpr(known);
    if (source === 'true') delete job.if;
    else job.if = known.type === 'literal' ? known.value : source;
    if (job.when) {
      const { when } = job;
      delete job.when;
      insertBefore(job, 'if' in job ? 'if' : 'steps', 'when', when);
    }
    if (later.type === 'literal') return undefined;
    notes.info(
      at,
      `\`${printExpr(later)}\` is only known once the jobs it needs ended, and Forgust decides a job’s \`if:\` before: each step checks it instead.`,
    );

    return later;
  }

  // ---- steps

  private convertSteps(job: Dict, scope: Scope, run: Dict, everyStep: Expr | undefined) {
    const { notes } = this;
    const steps = toList(job.steps).filter(isDict);
    const out: Dict[] = [];
    const uploads: Dict[] = [];
    const flags = scope.flags;
    let checkedOut = false;

    steps.forEach((step, i) => {
      const at = `${scope.at}.steps[${i}]`;
      const here = { ...scope, at };
      const action = actionName(step);

      if (typeof step.if === 'string' || typeof step.if === 'boolean' || everyStep) {
        let e: Expr | undefined =
          'if' in step ? this.condition(step.if, { ...here, at: `${at}.if` }, 'runtime') : literal(true);
        if (e && everyStep) e = statusOf(e) === 'success' ? everyStep : and(e, everyStep);
        if (e && action === 'actions/upload-artifact') e = this.uploadCondition(e, `${at}.if`);
        if (e) {
          if (momentOf(e) === 'mixed') e = this.split(e, scope, true);
          const same = 'if' in step && !everyStep && printExpr(e) === this.printed(step.if);
          if (e.type === 'literal' && e.value === true) delete step.if;
          else if (!same) {
            const value = e.type === 'literal' ? Boolean(e.value) : printExpr(e);
            if ('if' in step) step.if = value;
            else insertBefore(step, Object.keys(step)[0], 'if', value);
          }
        }
      }
      if ('name' in step) this.fixedName(step, here);
      if ('continue-on-error' in step && typeof step['continue-on-error'] !== 'boolean') {
        delete step['continue-on-error'];
        notes.todo(`${at}.continue-on-error`, 'Removed: it is `true` or `false`, never an expression.');
      }
      this.fixedNumber(step, 'timeout-minutes', at);

      if (typeof step.run === 'string') {
        this.checkScript(step.run, at);
        step.run = this.text(step.run, { ...here, at: `${at}.run` }, 'runtime');
        if (run.shell && !step.shell) step.shell = run.shell;
        if (run['working-directory'] && !step['working-directory'])
          step['working-directory'] = run['working-directory'];
        if (typeof step.shell === 'string') this.convertShell(step, at);
        this.fixed(step, 'working-directory', here);
      }
      if (isDict(step.env)) this.rewriteAll(step.env, { ...here, at: `${at}.env` }, 'runtime');

      const kept =
        action in builtinInputs
          ? this.convertBuiltin(step, action, here, uploads)
          : this.convertAction(step, action, here);
      if (kept) out.push(step);
      // another repository's is a `git clone` now
      if (kept && actionName(step) === 'actions/checkout') checkedOut = true;
      if (kept && typeof step.id === 'string') scope.steps.add(step.id);
    });
    scope.flags = flags;

    this.matchUploads(uploads, scope.at);
    if (out.length === 0) {
      out.push({ run: 'true' });
      notes.todo(`${scope.at}.steps`, 'No step is left: write what this job does.');
    }
    job.steps = Array.isArray(job.steps) ? takeOrigin(job.steps, out) : out;
    // Forgust checks out the commit by itself, unless told not to
    if (!checkedOut) insertBefore(job, 'steps', 'checkout', false);
  }

  private printed(value: unknown): string {
    const [part] = splitTemplate(String(value).trim());
    try {
      return printExpr(parseExpr(part && 'source' in part ? part.source : String(value)));
    } catch {
      return '';
    }
  }

  private fixedName(step: Dict, scope: Scope) {
    const name = String(step.name);
    const text = this.text(name, { ...scope, at: `${scope.at}.name` }, 'creation');
    if (text !== undefined) step.name = text;
    // a title is worth less than a note
    else
      step.name = splitTemplate(name)
        .map((p) => ('text' in p ? p.text : '…'))
        .join('');
  }

  private fixedNumber(map: Dict, key: string, at: string) {
    const value = map[key];
    if (value === undefined || (typeof value === 'number' && Number.isInteger(value) && value > 0)) return;
    if (typeof value === 'number' && value > 0) {
      map[key] = Math.ceil(value);

      return;
    }
    delete map[key];
    this.notes.todo(`${at}.${key}`, `Removed: \`${String(value)}\` isn’t a whole number of minutes.`);
  }

  private convertShell(step: Dict, at: string) {
    const shell = String(step.shell);
    if (['sh', 'bash', 'pwsh', 'python'].includes(shell) || shell.includes('{0}')) return;
    if (/^(powershell|cmd)$/.test(shell)) {
      step.shell = 'pwsh';
      this.notes.todo(`${at}.shell`, `\`${shell}\` is Windows’ own: it is \`pwsh\` now, if the image has it.`);
    } else step.shell = `${shell} {0}`;
  }

  private checkScript(script: string, at: string) {
    const says = (pattern: RegExp) => pattern.test(script);
    if (says(/(^|[\s;&|(])gh (api|pr|issue|release|run|workflow|repo|label)\b/m)) {
      this.notes.todo(`${at}.run`, '`gh` talks to GitHub: use Forgust’s API, with `glab` or `curl`.');
    }
    if (says(/(^|[\s;&|(])sudo\s/m)) {
      this.notes.todo(
        `${at}.run`,
        'Steps run as the image’s user, usually root, and most images have no `sudo`: remove it.',
      );
    }
    if (says(/(^|[\s;&|(])docker (compose|build|buildx|run|push|pull|login)\b/m)) {
      this.notes.todo(
        `${at}.run`,
        'Jobs have no Docker daemon: build images with a tool that needs none, and run others as `services:`.',
      );
    }
  }

  private convertAction(step: Dict, action: string, scope: Scope): boolean {
    if (typeof step.uses !== 'string') return true;
    const trouble = troubles.find(([pattern]) => pattern.test(action));
    if (trouble) this.notes.todo(`${scope.at}.uses`, `\`${action}\` ${trouble[1]}.`);
    else if (
      !action.startsWith('./') &&
      !/github\.token|secrets\.GITHUB_TOKEN/i.test(JSON.stringify(step.with ?? ''))
    ) {
      this.notes.info(
        'uses',
        `An action from another repository doesn’t get the job’s token by itself: one that calls Forgust takes it as an input, \`${wrap('github.token')}\`, and one that calls github.com a token made there, from a masked CI variable.`,
      );
    }
    if (isDict(step.with)) this.rewriteAll(step.with, { ...scope, at: `${scope.at}.with` }, 'runtime');

    return true;
  }

  /** An action Forgust's runner does itself. Returns false when the step goes. */
  private convertBuiltin(step: Dict, action: string, scope: Scope, uploads: Dict[]): boolean {
    const { notes } = this;
    const at = `${scope.at}.with`;
    const given = isDict(step.with) ? step.with : {};
    if ('env' in step) delete step.env;
    delete step['working-directory'];

    if (action === 'actions/checkout') {
      if (typeof given.repository === 'string' && !/github\.repository\s*\}\}$/.test(given.repository)) {
        const { repository, ref, path } = given;
        const env: Dict = {};
        // an expression goes through a variable: in the script, what it gives would be read as shell
        const read = (value: unknown, name: string) => {
          const text = this.text(String(value), { ...scope, at }, 'runtime');
          if (!text?.includes('${{')) return text?.replace(/["$`\\]/g, '\\$&');
          env[name] = text;

          return `$${name}`;
        };
        const branch = ref ? read(ref, 'CLONE_REF') : undefined;
        // in the workspace itself, as on GitHub, unless it says where
        const folder = path ? read(path, 'CLONE_PATH') : undefined;
        const from = read(repository, 'CLONE_REPOSITORY') ?? 'OWNER/NAME';
        const option = branch ? ` --branch="${branch}"` : '';
        rename(
          step,
          'uses',
          'run',
          `git clone --depth 1${option} -- "https://github.com/${from}" ${folder ? `"${folder}"` : '.'}`,
        );
        delete step.with;
        if (Object.keys(env).length > 0) step.env = env;
        notes.todo(
          scope.at,
          `Checks out another repository, \`${repository}\`: written as a \`git clone\`, check its address.`,
        );

        return true;
      }
      if (typeof given.ref === 'string') {
        const ref = this.text(given.ref, { ...scope, at: `${at}.ref` }, 'runtime') ?? '';
        const own =
          /^\$\{\{\s*github\.(sha|ref|ref_name|head_ref)(\s*\|\|\s*github\.(sha|ref|ref_name|head_ref))*\s*\}\}$/;
        if (!own.test(ref))
          notes.todo(
            `${at}.ref`,
            `Removed \`${given.ref}\`: the checkout is the pipeline’s commit. Add a \`git checkout\` if you need another.`,
          );
      }
      if ('path' in given) notes.todo(`${at}.path`, 'Removed: the checkout is the workspace itself.');
      if ('sparse-checkout' in given) notes.info(`${at}.sparse-checkout`, 'Removed: the whole tree is checked out.');
    }

    if (action.startsWith('actions/cache')) {
      if (!this.convertCache(given, scope)) return false;
    }
    if (action === 'actions/upload-artifact') {
      if (!this.convertUpload(given, scope)) return false;
      uploads.push(step);
    }
    if (action === 'actions/download-artifact') {
      if ('run-id' in given || 'repository' in given) {
        notes.todo(scope.at, 'Removed: a job gets the artifacts of its own pipeline only.');

        return false;
      }
      if ('pattern' in given)
        notes.info(`${at}.pattern`, 'Removed: it gets every artifact of the jobs this one needs.');
      const path = String(given.path ?? '.')
        .replace(/^\.\//, '')
        .replace(/\/$/, '');
      if (path && path !== '.' && !this.uploadsTo(path)) {
        notes.todo(
          `${at}.path`,
          `Removed \`${path}\`: artifacts are unpacked where they were made. Change the paths that read them.`,
        );
      }
      delete given.path;
    }

    const allowed = builtinInputs[action];
    for (const key of Object.keys(given)) {
      if (allowed.includes(key)) {
        // decided at the creation, save for the paths and keys read above
        if (typeof given[key] === 'string' && !action.startsWith('actions/cache'))
          this.fixed(given, key, { ...scope, at });
      } else delete given[key];
    }
    if (Object.keys(given).length === 0) delete step.with;

    return true;
  }

  /** Whether an artifact of the workflow is made of this folder: downloading it there changes nothing. */
  private uploadsTo(path: string): boolean {
    return Object.values(this.jobs).some(
      (job) =>
        isDict(job) &&
        toList(job.steps).some((s) => {
          if (!isDict(s) || actionName(s) !== 'actions/upload-artifact' || !isDict(s.with)) return false;
          const from = String(s.with.path ?? '').trim();

          return from.replace(/^\.\//, '').replace(/\/(\*\*?(\/\*)?)?$/, '') === path;
        }),
    );
  }

  private convertCache(given: Dict, scope: Scope): boolean {
    const { notes } = this;
    const at = `${scope.at}.with`;
    const lines = String(given.path ?? '')
      .split('\n')
      .map((l) => this.text(l.trim(), { ...scope, at: `${at}.path` }, 'creation') ?? '~')
      .filter(Boolean);
    const kept = lines.filter((l) => inWorkspace(l.replace(/^!/, '')));
    if (kept.every((l) => l.startsWith('!'))) {
      notes.todo(
        scope.at,
        `Removed the cache of ${code(lines)}: a cache keeps files of the workspace. Point the tool to a folder there (\`CARGO_HOME\`, \`npm_config_cache\`…), then cache it.`,
      );

      return false;
    }
    if (kept.length < lines.length) {
      notes.todo(
        `${at}.path`,
        `Removed ${code(lines.filter((l) => !kept.includes(l)))}: a cache keeps files of the workspace.`,
      );
    }
    given.path = kept.join('\n');

    const key = this.cacheKey(String(given.key ?? ''), { ...scope, at: `${at}.key` }, true);
    if (!key) {
      notes.todo(scope.at, 'Removed this cache: its key can’t be known when the pipeline is created.');

      return false;
    }
    given.key = key;
    if ('restore-keys' in given) {
      const keys = toList(given['restore-keys'])
        .flatMap((k) => String(k).split('\n'))
        .map((k) => (k.trim() ? this.cacheKey(k.trim(), { ...scope, at: `${at}.restore-keys` }, false) : ''))
        .filter(Boolean);
      if (keys.length > 0) given['restore-keys'] = keys.join('\n');
      else delete given['restore-keys'];
    }

    return true;
  }

  /** A cache key: one `hashFiles`, at its end, and no `/`. */
  private cacheKey(value: string, scope: Scope, hashed: boolean): string {
    let out = '';
    for (const part of splitTemplate(value)) {
      if ('text' in part) {
        out += part.text.replaceAll('/', '-');
        continue;
      }
      if (/^hashFiles\s*\(/i.test(part.source)) {
        if (!hashed) return out;
        const after = value.slice(value.indexOf(part.source) + part.source.length).replace(/^\s*\}\}/, '');
        if (after) this.notes.info(scope.at, `Cut after \`hashFiles\`, which ends a key: \`${after}\` is gone.`);

        return out + wrap(part.source);
      }
      if (part.source === 'runner.os') {
        out += wrap(part.source);
        continue;
      }
      const text = this.text(wrap(part.source), scope, 'creation');
      if (text === undefined) continue;
      if (/github\.(ref|ref_name|head_ref|base_ref|repository)\b/.test(text)) {
        this.notes.info(scope.at, `Without \`${part.source}\`, which may hold a \`/\`: a cache key has none.`);
        out = out.replace(/-$/, '');
      } else out += text.replaceAll('/', '-');
    }

    return out.replace(/^[-.]+/, '');
  }

  private convertUpload(given: Dict, scope: Scope): boolean {
    const { notes } = this;
    const at = `${scope.at}.with`;
    const lines = String(given.path ?? '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const workspace = /^\$\{\{\s*github\.workspace\s*\}\}\/?/;
    const paths = lines.map(
      (l) => this.text(l.replace(workspace, '') || '.', { ...scope, at: `${at}.path` }, 'creation') ?? '~',
    );
    const kept = paths.filter((l) => inWorkspace(l.replace(/^!/, '')));
    if (kept.length < paths.length) {
      const gone = lines.filter((_, i) => !kept.includes(paths[i]));
      notes.todo(
        `${at}.path`,
        `Removed ${code(gone)}: artifacts are files of the workspace, at paths known when the pipeline is created.`,
      );
    }
    if (kept.every((l) => l.startsWith('!'))) return false;
    given.path = kept.join('\n');
    const days = given['retention-days'];
    if (days !== undefined && !(Number(days) >= 1 && Number(days) <= 90)) delete given['retention-days'];

    return true;
  }

  /** Artifacts are uploaded when the job ends: by how it ended, or by what is known from the start. */
  private uploadCondition(e: Expr, at: string): Expr {
    if (['any', 'creation'].includes(momentOf(e)) || ['success', 'failure', 'always'].includes(statusOf(e) ?? ''))
      return e;
    const source = printExpr(e);
    const outcome = /\b(always|cancelled)\(\)/.test(source)
      ? 'always'
      : /\bfailure\(\)/.test(source)
        ? 'failure'
        : 'success';
    if (source !== '!cancelled()') {
      this.notes.todo(
        at,
        `\`${source}\` is now \`${outcome}()\`: artifacts are uploaded when the job ends, by how it ended only.`,
      );
    }

    return call(outcome);
  }

  /** Downloads of artifacts no job uploads any more, or that come from elsewhere: gone too. */
  private dropDownloads() {
    const name = (step: Dict) =>
      isDict(step.with) && step.with.name !== undefined ? String(step.with.name) : undefined;
    const steps = (job: unknown) => (isDict(job) ? toList(job.steps).filter(isDict) : []);
    for (const [id, job] of Object.entries(this.jobs)) {
      if (!isDict(job)) continue;
      const needs = toList(job.needs).map((n) => String(isDict(n) ? n.job : n));
      const found = needs.flatMap((n) => {
        const names = steps(this.jobs[n])
          .filter((s) => actionName(s) === 'actions/upload-artifact')
          .map((s) => name(s) ?? 'artifact');
        const other = this.jobs[n];

        return isDict(other) && 'pages' in other ? [...names, ''] : names;
      });
      const kept = steps(job).filter((step) => {
        if (actionName(step) !== 'actions/download-artifact') return true;
        const wanted = name(step);
        const there = wanted === undefined ? found.length > 0 : found.some((f) => namePattern(f).test(wanted));
        if (!there) {
          this.notes.todo(
            `jobs.${id}.steps`,
            `Removed the download of \`${wanted ?? 'every artifact'}\`: no job this one needs uploads it.`,
          );
        }

        return there;
      });
      if (kept.length === steps(job).length) continue;
      job.steps = takeOrigin(job.steps as object, kept.length > 0 ? kept : [{ run: 'true' }]);
    }
  }

  /** The artifacts of a job are uploaded together: at the same outcome, for as long. */
  private matchUploads(uploads: Dict[], at: string) {
    const outcomes = new Set(uploads.map((s) => (/^(failure|always)\(\)$/.test(String(s.if)) ? s.if : 'success()')));
    if (outcomes.size > 1) {
      const lost = uploads.map((s) => String(s.if ?? '')).filter((s) => s && !/^(success|failure|always)\(\)$/.test(s));
      if (lost.length > 0) {
        this.notes.todo(
          at,
          `Artifacts limited by ${code([...new Set(lost)])} are now uploaded every time: the uploads of a job share one condition. Move them to a job of their own.`,
        );
      }
      for (const step of uploads) step.if = 'always()';
      this.notes.info(at, 'Its artifacts are uploaded together, whatever the outcome: one job has one archive.');
    }
    const days = uploads
      .map((s) => (isDict(s.with) ? s.with['retention-days'] : undefined))
      .filter((d) => d !== undefined);
    if (new Set(days.map(String)).size > 1) {
      const longest = Math.max(...days.map(Number));
      for (const step of uploads)
        if (isDict(step.with) && 'retention-days' in step.with) step.with['retention-days'] = longest;
      this.notes.info(
        at,
        `Its artifacts are kept ${longest} days, the longest of its uploads: one job has one archive.`,
      );
    }
  }

  private listSecrets() {
    if (this.secrets.size > 0) {
      this.notes.todo(
        'secrets',
        `Make these CI variables, masked, in **Settings > CI/CD > Variables**: ${code([...this.secrets])}.`,
      );
    }
    if (this.variables.size > 0) {
      this.notes.todo(
        'vars',
        `Make these CI variables, not masked, in **Settings > CI/CD > Variables**: ${code([...this.variables])}.`,
      );
    }
  }
}

const supported = new Set([
  'contains',
  'startswith',
  'endswith',
  'format',
  'join',
  'success',
  'failure',
  'always',
  'cancelled',
]);

/** The operands of `a || b || c`. */
const disjuncts = (e: Expr): Expr[] => (e.type === 'or' ? [...disjuncts(e.a), ...disjuncts(e.b)] : [e]);

/** The names an artifact's may become, whatever its expressions give. */
function namePattern(name: string): RegExp {
  const source = splitTemplate(name).map((p) => ('text' in p ? p.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '.*'));

  return new RegExp(`^${source.join('')}$`);
}

const code = (names: string[]) => names.map((n) => `\`${n}\``).join(', ');

/** Adds a key in front of another one. */
function insertBefore(map: Dict, before: string, key: string, value: unknown) {
  const entries = Object.entries(map).filter(([k]) => k !== key);
  for (const k of Object.keys(map)) delete map[k];
  for (const [k, v] of entries) {
    if (k === before) map[key] = value;
    map[k] = v;
  }
  if (!(key in map)) map[key] = value;
}

/** A workflow of `.github/workflows`, as one of `.forgust/workflows`. */
export function convertGitHub(source: string, options: ConvertOptions): Conversion {
  const { root, comment } = readYaml(source);
  const converter = new GitHubConverter(root, options);
  converter.convert();

  return {
    file: `${toId(typeof root.name === 'string' ? root.name : 'ci').toLowerCase()}.yml`,
    yaml: writeYaml(root, comment),
    notes: converter.notes.sorted(),
  };
}
