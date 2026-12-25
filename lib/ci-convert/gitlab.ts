import { readYaml, referenceKey, writeYaml } from './document';
import { and, call, compare, context, type Expr, literal, mapExpr, not, or, printExpr, walk, wrap } from './expression';
import {
  type Conversion,
  ConvertError,
  type ConvertOptions,
  type Dict,
  inWorkspace,
  isDict,
  isDuration,
  Notes,
  needsBash,
  toId,
  toList,
  toStrings,
} from './shared';

/** The keys of the file that are no jobs. */
const globalKeys = new Set([
  'default',
  'include',
  'stages',
  'types',
  'variables',
  'workflow',
  'spec',
  'image',
  'services',
  'before_script',
  'after_script',
  'cache',
]);

/** What a job takes from `default:` when it doesn't say. */
const defaultKeys = [
  'image',
  'services',
  'before_script',
  'after_script',
  'cache',
  'tags',
  'artifacts',
  'retry',
  'timeout',
  'interruptible',
  'id_tokens',
];

/** The keys of a converted job, in the order they are written. */
const jobKeys = [
  'name',
  'needs',
  'if',
  'paths',
  'exists',
  'when',
  'start-in',
  'manual-confirmation',
  'allow-failure',
  'matrix',
  'runs-on',
  'image',
  'services',
  'env',
  'id-tokens',
  'secrets',
  'environment',
  'concurrency',
  'timeout',
  'retry',
  'checkout',
  'cache',
  'steps',
  'after',
  'coverage',
  'artifacts',
  'pages',
  'release',
];

const branchPipeline = and(
  compare(context('github', 'ref_type'), '==', 'branch'),
  compare(context('github', 'event_name'), '!=', 'merge_request'),
);
/** A pipeline of that branch, and not of a merge request from it. */
const onBranch = (name: string) =>
  and(
    compare(context('github', 'event_name'), '!=', 'merge_request'),
    compare(context('github', 'ref'), '==', `refs/heads/${name}`),
  );
const isEvent = (name: string) => compare(context('github', 'event_name'), '==', name);
const refName = context('github', 'ref_name');

/** GitLab's variables that expressions know, by another name. */
const knownVariables: Record<string, Expr> = {
  CI_COMMIT_SHA: context('github', 'sha'),
  CI_COMMIT_REF_NAME: refName,
  CI_COMMIT_BRANCH: refName,
  CI_COMMIT_TAG: refName,
  CI_PROJECT_PATH: context('github', 'repository'),
  CI_PROJECT_NAMESPACE: context('github', 'repository_owner'),
  CI_SERVER_URL: context('github', 'server_url'),
  GITLAB_USER_LOGIN: context('github', 'actor'),
  CI_MERGE_REQUEST_SOURCE_BRANCH_NAME: context('github', 'head_ref'),
  CI_MERGE_REQUEST_TARGET_BRANCH_NAME: context('github', 'base_ref'),
};

/** `$CI_PIPELINE_SOURCE`, as the events that start a workflow. */
const pipelineSources: Record<string, Expr> = {
  push: or(isEvent('push'), isEvent('tag')),
  merge_request_event: isEvent('merge_request'),
  schedule: isEvent('schedule'),
  web: isEvent('manual'),
};

type EventName = 'push' | 'tag' | 'merge_request' | 'manual' | 'schedule';
const eventNames: EventName[] = ['push', 'tag', 'merge_request', 'manual', 'schedule'];

/** What of a service's variables GitLab's jobs give it: those its image reads. */
const serviceVariables: [RegExp, RegExp][] = [
  [/postgres|postgis|timescale|pgvector/, /^(POSTGRES|PG)/],
  [/mysql|mariadb|percona/, /^(MYSQL|MARIADB)/],
  [/mongo/, /^MONGO/],
  [/rabbitmq/, /^RABBITMQ/],
  [/minio/, /^MINIO/],
  [/elasticsearch|opensearch/, /^(ES_|ELASTIC|OPENSEARCH|discovery)/],
];

/** A job once `extends:`, `default:` and `!reference` are written out. */
type Job = {
  name: string;
  id: string;
  at: string;
  raw: Dict;
  stage: number;
  variables: Map<string, string>;
  condition: Expr;
};

type Rules = { condition: Expr; when?: string; startIn?: string; extra: Dict; paths?: string[]; exists?: string[] };

class GitLabConverter {
  readonly notes = new Notes();
  private readonly globals = new Map<string, string>();
  /** The global variables **Run pipeline** asks for. */
  private readonly inputs: Dict = {};
  /** The CI variables that must exist for expressions to read them. */
  private readonly wanted = new Set<string>();
  private readonly stages: string[];
  private usesSchedule = false;

  constructor(
    private readonly root: Dict,
    private readonly options: ConvertOptions,
  ) {
    const named = toStrings(root.stages ?? root.types);
    const stages = named.length > 0 ? named : ['build', 'test', 'deploy'];
    this.stages = ['.pre', ...stages.filter((s) => s !== '.pre' && s !== '.post'), '.post'];
  }

  convert(): Dict {
    const { root, notes } = this;
    if ('include' in root) {
      notes.todo(
        'include',
        'Not read: the jobs and templates of included files aren’t here. Paste them in this file, then convert it.',
      );
    }
    if ('spec' in root)
      notes.todo('spec', 'Not read: `inputs` have no equivalent. Write the value of each `$[[ inputs.NAME ]]`.');
    this.readGlobals();

    const jobs = this.readJobs();
    if (jobs.length === 0) throw new ConvertError('This file has no job: a job is a key with a `script:`.');
    const everywhere = this.workflowRules();
    const rules = new Map(jobs.map((job) => [job, this.readRules(job, everywhere !== undefined)]));
    const alive = jobs.filter((job) => {
      const { condition } = rules.get(job) as Rules;
      const never = condition.type === 'literal' && !condition.value;
      if (never) notes.info(job.at, 'Removed: its rules never run it.');

      return !never;
    });
    if (alive.length === 0) throw new ConvertError('The rules of these jobs never run them.');
    for (const job of alive) job.condition = and(everywhere ?? literal(true), (rules.get(job) as Rules).condition);

    const { on, reached } = this.triggers(alive);
    // `on:` says it all but for the branch of a manual run: not worth a condition on every job
    if (everywhere && reached.every((f) => f.event === 'manual' || holds(assume(everywhere, f)))) {
      const manual = reached.find((f) => f.event === 'manual');
      if (manual && !holds(assume(everywhere, manual))) {
        notes.info('workflow.rules', 'Written as `on:`. A manual run can be of any branch.');
      }
      for (const job of alive) job.condition = (rules.get(job) as Rules).condition;
    }
    const out: Dict = { name: 'ci', on };
    const env = this.env(this.globals, new Set(), 'variables');
    if (Object.keys(env).length > 0) out.env = env;
    this.interruptible(alive, out);

    const converted: Dict = {};
    for (const job of alive) converted[job.id] = this.convertJob(job, alive, rules, reached);
    this.shareDefaults(converted, out);
    out.jobs = converted;
    if (this.wanted.size > 0) {
      notes.todo(
        'vars',
        `Make these CI variables, not masked, in **Settings > CI/CD > Variables**, for expressions to read them: ${code([...this.wanted])}.`,
      );
    }

    return out;
  }

  // ---- reading the file

  private readGlobals() {
    for (const [name, given] of Object.entries(isDict(this.root.variables) ? this.root.variables : {})) {
      const value = isDict(given) ? given.value : given;
      const text = value === undefined || value === null ? '' : String(value);
      this.globals.set(name, text);
      if (!isDict(given) || given.description === undefined) continue;
      const options = toStrings(given.options);
      this.inputs[name] = {
        ...(options.length > 0 ? { type: 'choice', options } : {}),
        description: String(given.description),
        ...(text ? { default: text } : {}),
      };
    }
  }

  /** What a `!reference [job, key]` names, anywhere in `value`. */
  private resolve(value: unknown, at: string, depth = 0): unknown {
    if (depth > 10) return undefined;
    if (Array.isArray(value)) {
      return value.flatMap((item) => {
        const found = this.resolve(item, at, depth);

        return isDict(item) && referenceKey in item ? toList(found) : [found];
      });
    }
    if (!isDict(value)) return value;
    if (referenceKey in value) {
      const path = toStrings(value[referenceKey]);
      const found = path.reduce<unknown>((from, key) => (isDict(from) ? from[key] : undefined), this.root);
      if (found === undefined)
        this.notes.todo(at, `\`!reference [${path.join(', ')}]\` names nothing in this file: it is left out.`);

      return this.resolve(found, at, depth + 1);
    }

    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, this.resolve(v, at, depth)]));
  }

  /** A job with those it extends, the last one winning. */
  private extended(name: string, seen: string[] = []): Dict {
    const own = this.root[name];
    if (!isDict(own)) return {};
    let merged: Dict = {};
    for (const parent of toStrings(own.extends)) {
      if (seen.includes(parent)) continue;
      if (!isDict(this.root[parent]))
        this.notes.todo(name, `It extends \`${parent}\`, which isn’t in this file: what it gives is missing.`);
      merged = merge(merged, this.extended(parent, [...seen, name]));
    }

    return merge(merged, own);
  }

  private readJobs(): Job[] {
    const { root, notes } = this;
    const defaults: Dict = { ...pick(root, defaultKeys), ...(isDict(root.default) ? root.default : {}) };
    const jobs: Job[] = [];
    for (const name of Object.keys(root)) {
      if (name.startsWith('.') || globalKeys.has(name) || !isDict(root[name])) continue;
      const raw = this.resolve(this.extended(name), name) as Dict;
      if ('trigger' in raw) {
        notes.todo(name, 'Removed: it starts another pipeline (`trigger:`), which Forgust doesn’t do.');
        continue;
      }
      if (!('script' in raw) && !('run' in raw)) {
        if ('release' in raw || 'pages' in raw) raw.script = ['true'];
        else {
          notes.todo(name, 'Removed: it has no `script:` in this file.');
          continue;
        }
      }
      const inherit = isDict(raw.inherit) ? raw.inherit : {};
      const inherits = (what: unknown, key: string) =>
        what === undefined || what === true || toStrings(what).includes(key);
      const shared = this.resolve(defaults, 'default') as Dict;
      for (const key of defaultKeys) {
        if (!(key in raw) && key in shared && inherits(inherit.default, key)) raw[key] = shared[key];
      }
      const variables = new Map([...this.globals].filter(([key]) => inherits(inherit.variables, key)));
      for (const [key, value] of Object.entries(isDict(raw.variables) ? raw.variables : {})) {
        variables.set(key, String((isDict(value) ? value.value : value) ?? ''));
      }
      const stage = String(raw.stage ?? 'test');
      let index = this.stages.indexOf(stage);
      if (index === -1) {
        notes.todo(name, `Its stage, \`${stage}\`, isn’t in \`stages:\`: it runs last.`);
        index = this.stages.length - 1;
      }
      const id = toId(
        name,
        jobs.map((j) => j.id),
      );
      jobs.push({ name, id, at: name, raw, stage: index, variables, condition: literal(true) });
    }

    return jobs;
  }

  // ---- conditions

  /** A condition of `rules:if`, as an expression. */
  private readCondition(source: string, variables: Map<string, string>, at: string): Expr {
    const pattern =
      /\s*(?:(\$\w+|\$\{\w+\})|("[^"]*"|'[^']*')|(\/(?:\\.|[^/\\])+\/[a-z]*)|(null\b)|(==|!=|=~|!~|&&|\|\||\(|\)))/y;
    const tokens: string[] = [];
    let index = 0;
    while (index < source.trimEnd().length) {
      pattern.lastIndex = index;
      const match = pattern.exec(source);
      if (!match) throw new Error(`unexpected \`${source.slice(index).trim().slice(0, 12)}\``);
      tokens.push(match[0].trim());
      index = pattern.lastIndex;
    }
    let next = 0;
    const eat = (token: string) => tokens[next] === token && ++next > 0;

    const variableOf = (token: string | undefined) =>
      token?.startsWith('$') ? token.replace(/[${}]/g, '') : undefined;
    const alternatives = (): Expr => {
      let e = all();
      while (eat('||')) e = or(e, all());

      return e;
    };
    const all = (): Expr => {
      let e = one();
      while (eat('&&')) e = and(e, one());

      return e;
    };
    const one = (): Expr => {
      if (eat('(')) {
        const e = alternatives();
        if (!eat(')')) throw new Error('a `)` is missing');

        return e;
      }
      const left = tokens[next++];
      if (left === undefined) throw new Error('it ends too early');
      const operator = tokens[next];
      if (!['==', '!=', '=~', '!~'].includes(operator)) return this.isSet(variableOf(left) ?? '', variables, at);
      next++;
      const right = tokens[next++];
      if (right === undefined) throw new Error('it ends too early');
      const positive = operator.endsWith('~')
        ? this.matches(variableOf(left), right, variables, at)
        : this.equals(left, right, variables, at);

      return operator.startsWith('!') ? negate(positive) : positive;
    };

    const e = alternatives();
    if (next < tokens.length) throw new Error(`unexpected \`${tokens[next]}\``);

    return e;
  }

  private condition(source: unknown, variables: Map<string, string>, at: string): Expr {
    try {
      return this.readCondition(String(source), variables, at);
    } catch (error) {
      this.notes.todo(
        at,
        `\`${String(source)}\` can’t be converted (${(error as Error).message}): the job never runs there.`,
      );

      return literal(false);
    }
  }

  /** `$NAME` alone: it has a value. */
  private isSet(name: string, variables: Map<string, string>, at: string): Expr {
    if (name === 'CI_COMMIT_BRANCH') return branchPipeline;
    if (name === 'CI_COMMIT_TAG') return compare(context('github', 'ref_type'), '==', 'tag');
    if (name.startsWith('CI_MERGE_REQUEST_')) return isEvent('merge_request');

    return this.value(name, variables, at);
  }

  private value(name: string, variables: Map<string, string>, at: string): Expr {
    if (name === 'CI_DEFAULT_BRANCH') return literal(this.options.defaultBranch);
    if (knownVariables[name]) return knownVariables[name];
    if (name in this.inputs) {
      // empty when the pipeline isn't started by hand
      const text = this.globals.get(name);

      return text ? or(context('inputs', name), literal(text)) : context('inputs', name);
    }
    const written = variables.get(name);
    if (written !== undefined && !written.includes('$')) {
      // a job's own is settled; the file's is a default, which the project's settings or a schedule may change
      if (written !== this.globals.get(name) || /^(CI|GITLAB)_/.test(name)) return literal(written);
      this.notes.info(
        at,
        `\`$${name}\` is \`${written}\` unless a CI variable of that name says otherwise: the file’s own \`env:\` can’t be read there.`,
      );

      return written ? or(context('vars', name), literal(written)) : context('vars', name);
    }
    if (name === 'CI_OPEN_MERGE_REQUESTS') {
      this.notes.info(
        at,
        '`$CI_OPEN_MERGE_REQUESTS` isn’t known: a branch with a merge request may run both pipelines.',
      );

      return literal(false);
    }
    if (/^(CI|GITLAB)_/.test(name)) {
      this.notes.todo(at, `\`$${name}\` isn’t known when a pipeline is created: it reads as empty.`);

      return literal('');
    }
    this.wanted.add(name);

    return context('vars', name);
  }

  private equals(left: string, right: string, variables: Map<string, string>, at: string): Expr {
    const [a, b] = left.startsWith('$') ? [left, right] : [right, left];
    if (!a.startsWith('$')) return literal(unquote(a) === unquote(b));
    const name = a.replace(/[${}]/g, '');
    if (b === 'null' || b === '""' || b === "''") return negate(this.isSet(name, variables, at));
    const other: Expr = b.startsWith('$') ? this.value(b.replace(/[${}]/g, ''), variables, at) : literal(unquote(b));
    if (other.type === 'literal') {
      const text = String(other.value);
      if (name === 'CI_PIPELINE_SOURCE') {
        if (text === 'schedule') this.usesSchedule = true;
        if (!pipelineSources[text])
          this.notes.todo(at, `No pipeline of Forgust starts from \`${text}\`: this never holds.`);

        return pipelineSources[text] ?? literal(false);
      }
      if (name === 'CI_COMMIT_BRANCH') return onBranch(text);
      if (name === 'CI_COMMIT_TAG') return compare(context('github', 'ref'), '==', `refs/tags/${text}`);
    }
    // two variables, the default branch on the left
    if (name === 'CI_DEFAULT_BRANCH' && b.startsWith('$')) return this.equals(b, a, variables, at);

    const value = this.value(name, variables, at);
    if (value.type === 'literal' && other.type === 'literal')
      return literal(String(value.value) === String(other.value));

    return compare(value, '==', other);
  }

  private matches(name: string | undefined, right: string, variables: Map<string, string>, at: string): Expr {
    let regex = right;
    if (regex.startsWith('$')) regex = variables.get(regex.replace(/[${}]/g, '')) ?? '';
    const read = /^\/(.+)\/([a-z]*)$/s.exec(regex);
    if (!name || !read) throw new Error('its pattern isn’t written out');
    const flags = [...read[2]].filter((f) => 'ims'.includes(f)).join('');
    const pattern = `${flags ? `(?${flags})` : ''}${read[1].replaceAll('\\/', '/')}`;
    if (/\(\?[=!<]/.test(pattern)) throw new Error('its pattern looks ahead or behind');
    if (name === 'CI_PIPELINE_SOURCE') {
      const test = new RegExp(read[1], flags);
      if (test.test('schedule')) this.usesSchedule = true;

      return Object.entries(pipelineSources)
        .filter(([source]) => test.test(source))
        .reduce<Expr>((e, [, is]) => or(e, is), literal(false));
    }
    const value = this.value(name, variables, at);
    if (value.type === 'literal') return literal(new RegExp(read[1], flags).test(String(value.value)));
    const found = call('matches', value, literal(pattern));

    return name === 'CI_COMMIT_BRANCH' || name === 'CI_COMMIT_TAG'
      ? and(this.isSet(name, variables, at), found)
      : found;
  }

  /** What `workflow:rules` says of every job; undefined when there is none. */
  private workflowRules(): Expr | undefined {
    const workflow = isDict(this.root.workflow) ? (this.resolve(this.root.workflow, 'workflow') as Dict) : {};
    if (!Array.isArray(workflow.rules)) return undefined;
    let e: Expr = literal(false);
    for (const rule of workflow.rules.filter(isDict).reverse()) {
      if ('changes' in rule || 'exists' in rule) {
        this.notes.todo(
          'workflow.rules',
          'A rule’s `changes` or `exists` is left out: filter with `paths:` under `on:`, or `exists:` on the jobs.',
        );
      }
      if ('variables' in rule)
        this.notes.todo('workflow.rules', 'A rule’s `variables` are left out: set them on the jobs.');
      const holds = 'if' in rule ? this.condition(rule.if, this.globals, 'workflow.rules') : literal(true);
      e = rule.when === 'never' ? and(negate(holds), e) : or(holds, e);
    }

    return e;
  }

  /** When a job runs: its `rules:`, or its `only:` and `except:`. */
  private readRules(job: Job, workflowRules: boolean): Rules {
    const { raw, at, variables } = job;
    const when = typeof raw.when === 'string' ? raw.when : undefined;
    const startIn = typeof raw.start_in === 'string' ? raw.start_in : undefined;
    if (when === 'never') return { condition: literal(false), extra: {} };
    if (!('rules' in raw)) {
      const { condition, paths } = this.onlyExcept(job, workflowRules);

      return { condition, when, startIn, paths, extra: {} };
    }

    const { notes } = this;
    const here = `${at}.rules`;
    const rules = toList(raw.rules).flat(3).filter(isDict);
    const running = rules.filter((r) => r.when !== 'never');
    let condition: Expr = literal(false);
    for (const rule of [...rules].reverse()) {
      const never = rule.when === 'never';
      let holds = 'if' in rule ? this.condition(rule.if, variables, here) : literal(true);
      if (never && ('changes' in rule || 'exists' in rule)) {
        // it can't be told: the job runs rather than not
        notes.todo(
          here,
          'A `when: never` rule on `changes` or `exists` is left out: see `paths:` and `exists:`, on the job.',
        );
        holds = literal(false);
      }
      condition = never ? and(negate(holds), condition) : or(holds, condition);
    }

    // `changes`, when every way to run has the same
    const changes = running.map((r) =>
      'changes' in r ? toStrings(isDict(r.changes) ? r.changes.paths : r.changes) : undefined,
    );
    const same = changes.length > 0 && changes.every((c) => c && String(c) === String(changes[0]));
    if (!same && changes.some(Boolean)) {
      notes.todo(
        here,
        'Only some of its rules have `changes`: they are left out, and the job runs whatever changed. `paths:` filters a whole job.',
      );
    }

    const exists = this.exists(running, here);

    // one `when` for the job: the most careful one
    const whens = [...new Set(running.map((r) => String(r.when ?? when ?? 'on_success')))];
    const chosen = ['manual', 'delayed', 'on_failure', 'always', 'on_success'].find((w) => whens.includes(w));
    if (whens.length > 1) {
      notes.todo(
        here,
        `Its rules run it ${code(whens)}, and a job has one \`when:\`. It is \`${chosen}\`: write a second job for the others.`,
      );
    }
    const delayed = running.find((r) => r.when === 'delayed' && r.start_in);
    const extra: Dict = {};
    if (running.length === 1)
      Object.assign(extra, pick(running[0], ['variables', 'allow_failure', 'needs', 'interruptible']));
    else if (running.some((r) => 'variables' in r || 'needs' in r)) {
      notes.todo(here, 'The `variables` and `needs` of its rules are left out: they aren’t the same for each.');
    }
    if (running.length > 1 && running.every((r) => r.allow_failure === true)) extra.allow_failure = true;

    return {
      condition,
      when: chosen,
      startIn: delayed ? String(delayed.start_in) : startIn,
      paths: same ? changes[0] : undefined,
      exists,
      extra: {
        ...extra,
        ...(chosen === 'manual' && !('allow_failure' in raw) && !('allow_failure' in extra)
          ? { allow_failure: false }
          : {}),
      },
    };
  }

  /** The files its rules want, when every way to run wants the same, in this repository. */
  private exists(running: Dict[], at: string): string[] | undefined {
    if (!running.some((r) => 'exists' in r)) return undefined;
    const wanted = running.map(({ exists }) => {
      if (isDict(exists) && 'project' in exists) return undefined;

      return toStrings(isDict(exists) ? exists.paths : exists).map((p) => p.replace(/^\.?\//, ''));
    });
    const [first] = wanted;
    // a pattern is written out, and names files
    const fits = first?.length && first.every((p) => p && !/[$!]|\/$/.test(p));
    if (fits && wanted.every((w) => String(w) === String(first))) return first;
    this.notes.todo(
      at,
      'The `exists` of its rules is left out, as if the files were there. `exists:` is for a whole job: files of this repository, without variables.',
    );

    return undefined;
  }

  private onlyExcept(job: Job, workflowRules: boolean): { condition: Expr; paths?: string[] } {
    const { raw, at, variables } = job;
    // a job that says nothing runs for branches and tags, unless `workflow:rules` decides
    const usual = workflowRules ? literal(true) : compare(context('github', 'event_name'), '!=', 'merge_request');
    const read = (given: unknown, key: string) => {
      const spec: Dict = isDict(given) ? given : { refs: given };
      const refs = toStrings(spec.refs).map((ref) => this.ref(ref, `${at}.${key}`));
      const tests = toStrings(spec.variables).map((v) => this.condition(v, variables, `${at}.${key}`));

      return {
        refs: refs.length > 0 ? refs.reduce(or) : undefined,
        variables: tests.length > 0 ? tests.reduce(or) : undefined,
        changes: 'changes' in spec ? toStrings(spec.changes) : undefined,
      };
    };
    let condition: Expr = usual;
    let paths: string[] | undefined;
    if ('only' in raw) {
      const only = read(raw.only, 'only');
      condition = and(only.refs ?? usual, only.variables ?? literal(true));
      paths = only.changes;
    }
    if ('except' in raw) {
      const except = read(raw.except, 'except');
      for (const e of [except.refs, except.variables]) if (e) condition = and(condition, negate(e));
      if (except.changes) this.notes.todo(`${at}.except`, 'Its `changes` are left out: see `paths-ignore:`.');
    }

    return { condition, paths };
  }

  /** A ref of `only:` or `except:`. */
  private ref(given: string, at: string): Expr {
    // `branches@group/project`, or `/…/@group/project`: an `@` of the pattern itself stays
    const ref = given.startsWith('/')
      ? given.replace(/^(\/.*[^\\]\/[a-zA-Z]*)@[\w./-]+$/, '$1')
      : given.replace(/@.*$/, '');
    const regex = /^\/(.+)\/([a-zA-Z]*)$/.exec(ref);
    if (regex) {
      const found = call(
        'matches',
        refName,
        literal(`${regex[2].includes('i') ? '(?i)' : ''}${regex[1].replaceAll('\\/', '/')}`),
      );

      return and(compare(context('github', 'event_name'), '!=', 'merge_request'), found);
    }
    switch (ref) {
      case 'branches':
        return branchPipeline;
      case 'tags':
        return compare(context('github', 'ref_type'), '==', 'tag');
      case 'merge_requests':
        return isEvent('merge_request');
      case 'pushes':
        return pipelineSources.push;
      case 'web':
        return isEvent('manual');
      case 'schedules':
        this.usesSchedule = true;

        return isEvent('schedule');
      case 'api':
      case 'triggers':
      case 'pipelines':
      case 'chat':
      case 'external':
      case 'external_pull_requests':
        this.notes.todo(at, `No pipeline of Forgust starts from \`${ref}\`: it is left out.`);

        return literal(false);
      default:
        return ref.includes('*')
          ? call('matches', refName, literal(`^${ref.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*')}$`))
          : onBranch(ref);
    }
  }

  /** The events that run a job at least, the branches they are for, and what is known of each. */
  private triggers(jobs: Job[]): { on: unknown; reached: Facts[] } {
    const { notes } = this;
    const reached: Facts[] = [];
    const on: Dict = {};
    for (const event of eventNames) {
      if (event === 'schedule' && !this.usesSchedule) continue;
      const facts: Facts = { event };
      const left = jobs.map((job) => assume(job.condition, facts)).filter((e) => !(e.type === 'literal' && !e.value));
      if (left.length === 0) continue;
      if (event === 'push') {
        const branches = left.map(branchesOf);
        const known = branches.every((b) => b !== undefined) ? [...new Set(branches.flat())] : [];
        if (known.length > 0) facts.branches = known as string[];
        on.push = facts.branches ? { branches: facts.branches } : null;
      } else if (event === 'manual') on.manual = Object.keys(this.inputs).length > 0 ? { inputs: this.inputs } : null;
      else if (event === 'schedule') {
        on.schedule = [{ cron: '0 3 * * *' }];
        notes.todo(
          'on.schedule',
          'GitLab keeps schedules in the project’s settings: write their times here, `0 3 * * *` is a placeholder.',
        );
      } else on[event] = null;
      reached.push(facts);
    }
    if (reached.length === 0) {
      on.manual = null;
      notes.todo('on', 'No event of Forgust runs these jobs: the workflow is left to **Run pipeline** (`manual`).');
    }
    const names = Object.keys(on);

    return { on: names.every((n) => on[n] === null) ? names : on, reached };
  }

  // ---- variables

  /** A text with GitLab's `$VARIABLES`, which Forgust doesn't expand outside of scripts. */
  private expand(
    text: string,
    job: { variables: Map<string, string>; matrix: Set<string> },
    moment: 'creation' | 'runtime',
    at: string,
  ) {
    const read = (value: string, seen: string[]): string =>
      value.replace(/\$\$|\$(?:\{(\w+)\}|(\w+))/g, (whole, braced?: string, bare?: string) => {
        const name = braced ?? bare;
        if (!name) return '$';
        if (job.matrix.has(name)) return wrap(`matrix.${name}`);
        if (name === 'CI_DEFAULT_BRANCH') return this.options.defaultBranch;
        if (name === 'CI_PROJECT_DIR') return moment === 'runtime' ? wrap('env.FORGUST_WORKSPACE') : '.';
        if (name === 'CI_TEMPLATE_REGISTRY_HOST') return 'registry.gitlab.com';
        if (knownVariables[name]) return wrap(printExpr(knownVariables[name]));
        const written = job.variables.get(name);
        if (written !== undefined && !(name in this.inputs) && !seen.includes(name))
          return read(written, [...seen, name]);
        if (moment === 'runtime') return wrap(`env.${name}`);
        if (name === 'CI_COMMIT_REF_SLUG' || name === 'CI_ENVIRONMENT_SLUG') {
          this.notes.todo(
            at,
            `\`$${name}\` isn’t known when the pipeline is created: it is the branch’s name now, which may hold a \`/\`.`,
          );

          return wrap('github.ref_name');
        }
        if (name in this.inputs) return wrap(`inputs.${name}`);
        // a CI variable can't take the name of one Forgust sets
        const own = name.replace(/^(CI|GITLAB)_/, '');
        this.wanted.add(own);
        if (own !== name)
          this.notes.todo(
            at,
            `\`${whole}\` isn’t known when the pipeline is created: it is read from a CI variable of yours, \`${own}\`.`,
          );

        return wrap(`vars.${own}`);
      });

    return read(text, []);
  }

  /** `text` with the variables this file gives a value to, and the others left as they are. */
  private written(text: string, variables: Map<string, string>, seen: string[] = []): string {
    return text.replace(/\$(?:\{(\w+)\}|(\w+))/g, (whole, braced, bare) => {
      const name = braced ?? bare;
      const value = seen.includes(name) ? undefined : variables.get(name);

      return value === undefined ? whole : this.written(value, variables, [...seen, name]);
    });
  }

  private env(variables: Map<string, string>, matrix: Set<string>, at: string): Dict {
    const out: Dict = {};
    for (const [name, value] of variables) {
      if (
        /^(GIT_(DEPTH|STRATEGY|SUBMODULE_\w+|LFS_SKIP_SMUDGE|CHECKOUT|CLEAN_FLAGS|FETCH_EXTRA_FLAGS|CLONE_PATH)|FF_\w+|DOCKER_AUTH_CONFIG)$/.test(
          name,
        )
      ) {
        if (/^(GIT_(CLEAN|FETCH|CLONE|CHECKOUT)|FF_)/.test(name))
          this.notes.info(at, `Removed \`${name}\`: it is for GitLab’s runner.`);
        else if (name === 'DOCKER_AUTH_CONFIG')
          this.notes.todo(
            at,
            '`DOCKER_AUTH_CONFIG` must be a CI variable of the project: it is read before the job starts.',
          );
        continue;
      }
      if (matrix.has(name)) continue;
      const scope = { variables: new Map([...variables].filter(([key]) => key !== name)), matrix };
      out[name] = this.expand(value, scope, 'runtime', `${at}.${name}`);
      // itself: a CI variable the job gets already
      if (out[name] === wrap(`env.${name}`)) delete out[name];
    }

    return out;
  }

  // ---- the jobs

  private convertJob(job: Job, jobs: Job[], rules: Map<Job, Rules>, reached: Facts[]): Dict {
    const { raw, at } = job;
    const out: Dict = {};
    const rule = rules.get(job) as Rules;
    if (isDict(rule.extra.variables)) {
      for (const [k, v] of Object.entries(rule.extra.variables)) job.variables.set(k, String(v));
      raw.variables = { ...(isDict(raw.variables) ? raw.variables : {}), ...rule.extra.variables };
    }
    if ('needs' in rule.extra) raw.needs = rule.extra.needs;

    const matrix = this.matrix(raw, at);
    const scope = { variables: job.variables, matrix: new Set(matrix?.names ?? []) };
    const fixed = (value: unknown, key: string) => this.expand(String(value), scope, 'creation', `${at}.${key}`);

    if (job.id !== job.name) out.name = job.name.replaceAll('${{', '$ {{');
    const needs = this.needs(job, jobs, rules, reached);
    if (needs.length > 0) out.needs = needs;

    const condition = reached.every((facts) => holds(assume(job.condition, facts)))
      ? undefined
      : simplest(job.condition, reached);
    if (condition) out.if = printExpr(condition);
    if (rule.paths && rule.paths.length > 0) out.paths = rule.paths.map((p) => fixed(p, 'changes'));
    if (rule.exists) out.exists = rule.exists;

    if (rule.when && rule.when !== 'on_success') {
      out.when = rule.when;
      if (rule.when === 'delayed') out['start-in'] = rule.startIn && isDuration(rule.startIn) ? rule.startIn : '30m';
      if (rule.when === 'manual' && typeof raw.manual_confirmation === 'string')
        out['manual-confirmation'] = raw.manual_confirmation;
    }
    const allow = rule.extra.allow_failure ?? raw.allow_failure;
    if (isDict(allow)) out['allow-failure'] = { 'exit-codes': toList(allow.exit_codes) };
    else if (allow === true || (allow === undefined && rule.when === 'manual')) out['allow-failure'] = true;

    if (matrix) out.matrix = matrix.value;
    const tags = toStrings(raw.tags).filter((t) => !/^saas-|^gitlab-org/.test(t));
    if (tags.length > 0) out['runs-on'] = tags.map((t) => fixed(t, 'tags'));
    this.image(raw, out, scope, at);
    if ('services' in raw) this.services(raw, job, out, scope);

    // its own variables, and the global ones made of those it changes
    const changed = new Set(scope.matrix);
    for (const [k, v] of job.variables) if (this.globals.get(k) !== v) changed.add(k);
    for (let size = -1; size !== changed.size; ) {
      size = changed.size;
      for (const [k, v] of job.variables) {
        if ([...v.matchAll(/\$\{?(\w+)/g)].some(([, name]) => name !== k && changed.has(name))) changed.add(k);
      }
    }
    const own = new Map([...job.variables].filter(([k]) => changed.has(k)));
    const env = { ...this.env(own, scope.matrix, `${at}.variables`) };
    for (const name of scope.matrix) env[name] = wrap(`matrix.${name}`);
    const scripts = JSON.stringify([raw.before_script, raw.script, raw.after_script]);
    if (/\bCI_PROJECT_DIR\b/.test(scripts)) env.CI_PROJECT_DIR = wrap('env.FORGUST_WORKSPACE');
    if (/\bCI_JOB_STAGE\b/.test(scripts)) env.CI_JOB_STAGE = this.stages[job.stage];
    if (Object.keys(env).length > 0) out.env = env;

    this.checkout(job, out);
    this.timing(raw, out, fixed, at);
    this.files(raw, out, fixed, at, job);
    if (typeof raw.coverage === 'string') out.coverage = raw.coverage;
    this.deployment(raw, job, jobs, out, fixed);
    this.steps(raw, out, at);
    this.leftovers(raw, at);

    return pick(out, jobKeys);
  }

  /** The jobs to wait for: its `needs:`, or what its stage meant. */
  private needs(job: Job, jobs: Job[], rules: Map<Job, Rules>, reached: Facts[]): unknown[] {
    const { raw, at } = job;
    const { notes } = this;
    const always = (other: Job) => {
      const facts = reached.filter((f) => holds(assume(other.condition, f), true));

      return (
        facts.length === reached.length &&
        reached.every((f) => holds(assume(other.condition, f))) &&
        !rules.get(other)?.paths &&
        !rules.get(other)?.exists
      );
    };
    const wanted = 'dependencies' in raw ? toStrings(raw.dependencies) : undefined;
    const write = (other: Job, optional: boolean, artifacts: boolean) =>
      optional || !artifacts
        ? { job: other.id, ...(artifacts ? {} : { artifacts: false }), ...(optional ? { optional: true } : {}) }
        : other.id;

    if ('needs' in raw) {
      const out: unknown[] = [];
      const seen = new Set<string>();
      for (const need of toList(raw.needs).flat()) {
        const spec: Dict = isDict(need) ? need : { job: need };
        if ('project' in spec || 'pipeline' in spec) {
          notes.todo(
            `${at}.needs`,
            'Removed what it takes from another pipeline: a job gets the artifacts of its own only.',
          );
          continue;
        }
        const other = jobs.find((j) => j.name === String(spec.job));
        if (!other) {
          notes.todo(`${at}.needs`, `Removed \`${String(spec.job)}\`: there is no such job here.`);
          continue;
        }
        if (other === job || seen.has(other.id)) continue;
        seen.add(other.id);
        out.push(
          write(other, spec.optional === true, spec.artifacts !== false && (!wanted || wanted.includes(other.name))),
        );
      }

      return out;
    }

    const earlier = jobs.filter((j) => j.stage < job.stage);
    const keeps = (j: Job) => isDict(j.raw.artifacts) && (!wanted || wanted.includes(j.name));
    // the jobs another one waits for already, if it is always there
    const covered = new Set<Job>();
    if (rules.get(job)?.when !== 'on_failure') {
      const waits = (j: Job): Job[] =>
        'needs' in j.raw
          ? toList(j.raw.needs).flatMap((n) => jobs.find((o) => o.name === String(isDict(n) ? n.job : n)) ?? [])
          : jobs.filter((o) => o.stage < j.stage);
      for (const j of earlier) {
        // one that runs after a failure too says nothing of those before it
        if (always(j) && ['on_success', 'delayed'].includes(rules.get(j)?.when ?? 'on_success'))
          for (const w of waits(j)) covered.add(w);
      }
    }

    return earlier
      .filter((j) => !covered.has(j) || keeps(j))
      .map((j) => write(j, !always(j), !wanted || wanted.includes(j.name)));
  }

  private matrix(raw: Dict, at: string): { value: Dict; names: string[] } | undefined {
    const { parallel } = raw;
    if (typeof parallel === 'number') {
      return parallel > 1
        ? { value: { node: Array.from({ length: parallel }, (_, i) => i + 1) }, names: [] }
        : undefined;
    }
    if (!isDict(parallel) || !Array.isArray(parallel.matrix)) return undefined;
    const entries = parallel.matrix
      .filter(isDict)
      .map((e) => Object.entries(e).map(([k, v]) => [k, toStrings(v)] as const));
    const names = [...new Set(entries.flatMap((e) => e.map(([k]) => k)))];
    if (entries.length === 1) return { value: Object.fromEntries(entries[0]), names };
    // several entries are several matrices: each of their jobs, written out
    const include = entries.flatMap((entry) =>
      entry.reduce<Dict[]>((all, [k, values]) => all.flatMap((c) => values.map((v) => ({ ...c, [k]: v }))), [{}]),
    );
    if (include.length > 256) this.notes.todo(`${at}.parallel`, 'It makes more than 256 jobs, the most a matrix has.');

    return { value: { include: include.map((c) => Object.fromEntries(names.map((n) => [n, c[n] ?? '']))) }, names };
  }

  private image(raw: Dict, out: Dict, scope: Parameters<typeof this.expand>[1], at: string) {
    const given = isDict(raw.image) ? raw.image : { name: raw.image };
    if (!given.name) {
      // on a runner whose jobs run on the machine itself
      if ('runs-on' in out && !('services' in raw)) {
        this.notes.info(
          `${at}.image`,
          'It has no image: it runs on the machine of a runner with these tags. Set `image:` if it ran in a container.',
        );

        return;
      }
      out.image = 'alpine:latest';
      this.notes.todo(`${at}.image`, 'It had none, and took the runner’s: `alpine:latest` is a placeholder.');

      return;
    }
    const proxied = String(given.name).replace(/\$\{?CI_DEPENDENCY_PROXY(_DIRECT)?_GROUP_IMAGE_PREFIX\}?\//, '');
    const name = this.expand(proxied, scope, 'creation', `${at}.image`);
    const more = this.imageOptions(given, scope, `${at}.image`);
    if ('entrypoint' in given) out.image = { name, entrypoint: toStrings(given.entrypoint), ...more };
    else out.image = Object.keys(more).length > 0 ? { name, ...more } : name;
    if (/(^|\/)docker:/.test(name))
      this.notes.todo(
        `${at}.image`,
        'Jobs have no Docker daemon: build images with a tool that needs none, such as Buildah or Kaniko.',
      );
  }

  /** What an image, or a service's, says of how it is pulled. */
  private imageOptions(given: Dict, scope: Parameters<typeof this.expand>[1], at: string): Dict {
    const out: Dict = {};
    const policies = toStrings(given.pull_policy);
    if (policies.length > 0) out['pull-policy'] = policies[0];
    if (policies.length > 1)
      this.notes.info(at, `Its pull policy is \`${policies[0]}\`, the first of ${code(policies)}: an image has one.`);
    const docker = isDict(given.docker) ? given.docker : {};
    if (docker.platform) out.platform = this.expand(String(docker.platform), scope, 'creation', at);
    if ('user' in docker) this.notes.todo(at, 'Removed `docker:user`: a job runs as the user of its image.');

    return out;
  }

  private services(raw: Dict, job: Job, out: Dict, scope: Parameters<typeof this.expand>[1]) {
    const services: Dict = {};
    const at = `${job.at}.services`;
    for (const given of toList(raw.services)) {
      const spec: Dict = isDict(given) ? given : { name: given };
      const name = this.expand(String(spec.name ?? ''), scope, 'creation', at);
      if (/(^|\/)docker:.*dind/.test(name)) {
        this.notes.todo(at, `Removed \`${name}\`: jobs are unprivileged, without a Docker daemon.`);
        continue;
      }
      const aliases = String(spec.alias ?? '')
        .split(/[\s,]+/)
        .filter(Boolean);
      const named =
        aliases[0] ??
        name
          .replace(/@.*$/, '')
          .replace(/:[^/]*$/, '')
          .replaceAll('/', '-');
      const alias = named.replace(/[^A-Za-z0-9-]/g, '-');
      if (alias !== named) {
        this.notes.todo(
          at,
          `\`${named}\` is named \`${alias}\` now, a service’s name being a host name: change the addresses that use it.`,
        );
      }
      if (aliases.length > 1)
        this.notes.todo(at, `\`${alias}\` had other names (${code(aliases.slice(1))}): a service has one.`);
      // GitLab gives a service the job's variables
      const variables = new Map<string, string>();
      const reads = serviceVariables.find(([image]) => image.test(name))?.[1];
      for (const [k, v] of job.variables) if (reads?.test(k)) variables.set(k, v);
      if (isDict(spec.variables)) for (const [k, v] of Object.entries(spec.variables)) variables.set(k, String(v));
      const env = Object.fromEntries(
        [...variables].map(([k, v]) => [
          k,
          this.expand(
            v,
            { ...scope, variables: new Map([...scope.variables].filter(([n]) => n !== k)) },
            'creation',
            at,
          ),
        ]),
      );
      const more = this.imageOptions(spec, scope, at);
      const service: Dict = {
        image: Object.keys(more).length > 0 ? { name, ...more } : name,
        ...(Object.keys(env).length > 0 ? { env } : {}),
        ...('entrypoint' in spec ? { entrypoint: toStrings(spec.entrypoint) } : {}),
        ...('command' in spec ? { command: toStrings(spec.command) } : {}),
      };
      // the servers themselves, not the exporters and tools named after them
      const image =
        name
          .replace(/@.*$/, '')
          .replace(/:[^/]*$/, '')
          .split('/')
          .pop() ?? '';
      if (/^(postgres|postgresql|postgis|timescaledb|timescaledb-ha|pgvector)$/.test(image))
        service.health = { cmd: 'pg_isready' };
      else if (/^(redis|redis-stack|redis-stack-server|valkey)$/.test(image))
        service.health = { cmd: `${image === 'valkey' ? 'valkey' : 'redis'}-cli ping` };
      services[alias] = Object.keys(service).length === 1 && service.image === name ? name : service;
    }
    if (Object.keys(services).length === 0) return;
    out.services = services;
    this.notes.info(
      'services',
      'A service gets the variables written under it only, not the job’s: those its image reads are copied. Check them.',
    );
  }

  private checkout(job: Job, out: Dict) {
    const get = (name: string) => job.variables.get(name);
    if (get('GIT_STRATEGY') === 'none' || get('GIT_STRATEGY') === 'empty') {
      out.checkout = false;

      return;
    }
    const depth = Number(get('GIT_DEPTH') ?? Number.NaN);
    const submodules = get('GIT_SUBMODULE_STRATEGY');
    const checkout: Dict = {};
    if (Number.isInteger(depth) && depth >= 0) checkout.depth = depth;
    if (submodules === 'recursive' || submodules === 'normal')
      checkout.submodules = submodules === 'recursive' ? 'recursive' : true;
    if (Object.keys(checkout).length > 0) out.checkout = checkout;
  }

  private timing(raw: Dict, out: Dict, fixed: (value: unknown, key: string) => string, at: string) {
    if (raw.timeout !== undefined) {
      if (isDuration(String(raw.timeout))) out.timeout = String(raw.timeout);
      else this.notes.todo(`${at}.timeout`, `Removed \`${String(raw.timeout)}\`: write it as \`1h 30m\`.`);
    }
    const { retry } = raw;
    if (typeof retry === 'number' && retry > 0) out.retry = Math.min(retry, 2);
    else if (isDict(retry)) {
      const known = ['always', 'unknown_failure', 'script_failure', 'runner_system_failure', 'job_execution_timeout'];
      const reasons: Record<string, string> = { stuck_or_timeout_failure: 'job_execution_timeout' };
      const when = [...new Set(toStrings(retry.when).map((w) => reasons[w] ?? w))];
      const kept = when.filter((w) => known.includes(w));
      // without a reason left, it would be retried whatever the failure
      const none = when.length > 0 && kept.length === 0 && !('exit_codes' in retry);
      if (kept.length < when.length) {
        const gone = code(when.filter((w) => !kept.includes(w)));
        if (none)
          this.notes.todo(
            `${at}.retry`,
            `Removed: Forgust doesn’t have its reasons, ${gone}. The closest is \`runner_system_failure\`.`,
          );
        else this.notes.info(`${at}.retry`, `Removed ${gone}: reasons Forgust doesn’t have.`);
      }
      if (!none) {
        out.retry = {
          max: Math.min(Number(retry.max ?? 0), 2),
          ...(kept.length > 0 ? { when: kept } : {}),
          ...('exit_codes' in retry ? { 'exit-codes': toList(retry.exit_codes) } : {}),
        };
      }
    }
    if (raw.resource_group !== undefined) {
      out.concurrency = { group: fixed(raw.resource_group, 'resource_group') };
    }
  }

  /** A path of the workspace, or nothing. */
  private path(value: unknown, fixed: (value: unknown, key: string) => string, at: string, key: string): string[] {
    const path = String(value)
      .replace(/^\$\{?CI_PROJECT_DIR\}?\/?/, '')
      .replace(/^\.\//, '');
    const out = fixed(path || '.', key);
    if (inWorkspace(out)) return [out];
    this.notes.todo(`${at}.${key}`, `Removed \`${String(value)}\`: only files of the workspace are kept.`);

    return [];
  }

  private files(raw: Dict, out: Dict, fixed: (value: unknown, key: string) => string, at: string, job: Job) {
    const { notes } = this;
    const paths = (value: unknown, key: string) => toStrings(value).flatMap((p) => this.path(p, fixed, at, key));

    if (isDict(raw.artifacts)) {
      const given = raw.artifacts;
      const artifacts: Dict = {};
      const kept = paths(given.paths, 'artifacts');
      if (kept.length > 0) {
        artifacts.paths = kept;
        const exclude = paths(given.exclude, 'artifacts');
        if (exclude.length > 0) artifacts.exclude = exclude;
      }
      if (typeof given.when === 'string' && given.when !== 'on_success') artifacts.when = given.when;
      if (given.expire_in !== undefined) {
        const expire = String(given.expire_in).replace(/\band\b|,/g, ' ');
        if (/^\d+$/.test(expire)) artifacts['expire-in'] = `${expire}s`;
        else if (expire === 'never' || isDuration(expire)) artifacts['expire-in'] = expire;
        else
          notes.todo(`${at}.artifacts`, `Removed \`expire_in: ${String(given.expire_in)}\`: write it as \`1 week\`.`);
      }
      const reports: Dict = {};
      const names = ['junit', 'dotenv', 'sast', 'secret_detection', 'dependency_scanning', 'container_scanning'];
      const gone: string[] = [];
      for (const [name, value] of Object.entries(isDict(given.reports) ? given.reports : {})) {
        if (name === 'coverage_report' && isDict(value)) reports.coverage = paths(value.path, 'artifacts');
        else if (names.includes(name)) reports[name.replaceAll('_', '-')] = paths(value, 'artifacts');
        else gone.push(name);
      }
      if (gone.length > 0)
        notes.todo(`${at}.artifacts`, `Removed the reports ${code(gone)}, which Forgust doesn’t read yet.`);
      if (Object.keys(reports).length > 0) artifacts.reports = reports;
      if (given.untracked === true) notes.todo(`${at}.artifacts`, 'Removed `untracked`: list the paths.');
      const limits = [
        ...(given.access !== undefined && given.access !== 'all' ? [`access: ${String(given.access)}`] : []),
        ...(given.public === false ? ['public: false'] : []),
      ];
      if (limits.length > 0) {
        notes.todo(
          `${at}.artifacts`,
          `Removed ${code(limits)}, which Forgust doesn’t have: whoever sees the job can download its artifacts. Keep private files out of them.`,
        );
      }
      const labels = ['name', 'expose_as'].filter((key) => key in given);
      if (labels.length > 0) notes.info(`${at}.artifacts`, `Removed ${code(labels)}, which Forgust doesn’t have.`);
      if ('paths' in artifacts || 'reports' in artifacts) out.artifacts = artifacts;
    }

    const caches = toList(raw.cache)
      .filter(isDict)
      .filter((c) => Object.keys(c).length > 0);
    const converted: Dict[] = [];
    const seen = new Set<string>();
    for (const given of caches) {
      const kept = paths(given.paths, 'cache');
      if (given.untracked === true) notes.todo(`${at}.cache`, 'Removed `untracked`: list the paths.');
      if (kept.length === 0) continue;
      const cache: Dict = { key: this.cacheKey(given.key, job, at), paths: kept };
      const fallbacks = toStrings(given.fallback_keys)
        .map((k) => this.keyText(k, job, at))
        .filter(Boolean);
      if (fallbacks.length > 0) cache['fallback-keys'] = fallbacks;
      if (typeof given.policy === 'string' && given.policy !== 'pull-push') {
        if (['pull', 'push'].includes(given.policy)) cache.policy = given.policy;
        else
          notes.todo(
            `${at}.cache`,
            `Removed \`policy: ${given.policy}\`: it is \`pull\`, \`push\` or \`pull-push\`, written out.`,
          );
      }
      if (typeof given.when === 'string' && given.when !== 'on_success') cache.when = given.when;
      const key = JSON.stringify(cache.key);
      if (seen.has(key)) {
        notes.todo(`${at}.cache`, `Two of its caches would have the key \`${key}\`: the second is left out.`);
        continue;
      }
      seen.add(key);
      converted.push(cache);
    }
    if (converted.length > 0) out.cache = converted.length === 1 ? converted[0] : converted;
  }

  private cacheKey(key: unknown, job: Job, at: string): unknown {
    if (!isDict(key)) return this.keyText(String(key ?? 'default'), job, at) || 'default';
    const prefix = key.prefix === undefined ? '' : this.keyText(String(key.prefix), job, at);

    return { files: toStrings(key.files), ...(prefix ? { prefix } : {}) };
  }

  /** The text of a cache key, which holds no `/`: without the names of branches. */
  private keyText(key: string, job: Job, at: string): string {
    const text = key
      .replace(/\$\{?CI_JOB_NAME(_SLUG)?\}?/g, job.id)
      .replace(/\$\{?CI_JOB_STAGE\}?/g, this.stages[job.stage])
      .replace(/\$\{?CI_(COMMIT_REF_SLUG|COMMIT_REF_NAME|COMMIT_BRANCH|PROJECT_\w+|MERGE_REQUEST_\w+)\}?/g, '');
    if (/CI_(COMMIT_REF|COMMIT_BRANCH|MERGE_REQUEST)/.test(key)) {
      this.notes.info(
        `${at}.cache`,
        'Its key no longer has the branch’s name, which may hold a `/`: branches share the cache, save for the protected ones.',
      );
    }
    const matrix = new Set(this.matrix(job.raw, at)?.names);

    return this.expand(text, { variables: job.variables, matrix }, 'creation', `${at}.cache`)
      .replaceAll('/', '-')
      .replace(/-{2,}/g, '-')
      .replace(/^[-.]+|-+$/g, '');
  }

  private deployment(raw: Dict, job: Job, jobs: Job[], out: Dict, fixed: (value: unknown, key: string) => string) {
    const { notes } = this;
    const { at } = job;
    const { environment } = raw;
    if (typeof environment === 'string') out.environment = fixed(environment, 'environment');
    else if (isDict(environment) && environment.name !== undefined) {
      const e: Dict = { name: fixed(environment.name, 'environment') };
      if (environment.url !== undefined) e.url = fixed(environment.url, 'environment');
      if (typeof environment.action === 'string' && environment.action !== 'start') e.action = environment.action;
      if (environment.on_stop !== undefined) {
        const stop = jobs.find((j) => j.name === environment.on_stop);
        if (stop) e['on-stop'] = stop.id;
        else
          notes.todo(
            `${at}.environment`,
            `Removed \`on_stop: ${String(environment.on_stop)}\`: there is no such job here.`,
          );
      }
      if (environment.auto_stop_in !== undefined && isDuration(String(environment.auto_stop_in)))
        e['auto-stop-in'] = environment.auto_stop_in;
      if (environment.deployment_tier !== undefined) e['deployment-tier'] = environment.deployment_tier;
      if ('kubernetes' in environment)
        notes.todo(`${at}.environment`, 'Removed `kubernetes`, which Forgust doesn’t have yet.');
      out.environment = Object.keys(e).length === 1 ? e.name : e;
    }

    if (isDict(raw.id_tokens)) {
      const tokens: Dict = {};
      for (const [name, token] of Object.entries(raw.id_tokens)) {
        const aud = toStrings(isDict(token) ? token.aud : undefined).map((a) => this.written(a, job.variables));
        const unknown = aud.filter((a) => a.includes('$'));
        if (unknown.length > 0) {
          notes.todo(
            `${at}.id_tokens.${name}`,
            `Write the value of ${code(unknown)}: an \`aud\` is signed as it is, without variables or expressions.`,
          );
        }
        tokens[name] = { aud: aud.length === 1 ? aud[0] : aud };
      }
      out['id-tokens'] = tokens;
    }
    if (isDict(raw.secrets)) {
      const secrets: Dict = {};
      for (const [name, given] of Object.entries(raw.secrets)) {
        const vault = isDict(given) ? given.vault : undefined;
        const [text, mount = 'kv-v2'] = typeof vault === 'string' ? vault.split('@') : [''];
        const field = text.split('/').pop();
        if (isDict(vault) && isDict(vault.engine) && vault.path && vault.field) {
          secrets[name] = { path: `${String(vault.engine.path)}/${String(vault.path)}`, field: String(vault.field) };
        } else if (field && text.includes('/'))
          secrets[name] = { path: `${mount}/${text.slice(0, -field.length - 1)}`, field };
        else
          notes.todo(
            `${at}.secrets`,
            `Removed \`${name}\`: Forgust reads secrets from OpenBao or HashiCorp Vault only.`,
          );
      }
      if (Object.keys(secrets).length > 0) {
        out.secrets = secrets;
        notes.todo(
          `${at}.secrets`,
          'Needs the instance’s secret storage, and a `role` when the default one can’t read them. A step reads them as `secrets.NAME`.',
        );
      }
    }

    const published = isDict(raw.pages) ? raw.pages.publish : raw.publish;
    if ((job.name === 'pages' && raw.pages !== false) || raw.pages === true || isDict(raw.pages)) {
      out.pages = published === undefined ? true : { publish: String(published) };
    }
    if (isDict(raw.release)) {
      const { release } = raw;
      const text = (key: string) => (release[key] === undefined ? undefined : fixed(release[key], 'release'));
      const links = isDict(release.assets) ? toList(release.assets.links).filter(isDict) : [];
      const e: Dict = {
        'tag-name': text('tag_name') ?? wrap('github.ref_name'),
        'tag-message': text('tag_message'),
        name: text('name'),
        description: text('description'),
        ref: text('ref'),
        'released-at': text('released_at'),
      };
      if (links.length > 0) {
        e.assets = {
          links: links.map((l) => ({
            name: fixed(l.name, 'release'),
            url: fixed(l.url, 'release'),
            ...(l.filepath ? { filepath: fixed(l.filepath, 'release') } : {}),
            ...(l.link_type ? { 'link-type': l.link_type } : {}),
          })),
        };
      }
      out.release = Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined));
      if ('milestones' in release) notes.todo(`${at}.release`, 'Removed `milestones`, which come later.');
      if (/\.(md|txt)$/.test(String(release.description ?? ''))) {
        notes.todo(`${at}.release`, 'Its `description` is a text in Forgust, never a file to read.');
      }
    }
  }

  private steps(raw: Dict, out: Dict, at: string) {
    const { notes } = this;
    const lines = (value: unknown) =>
      toList(value)
        .flat(10)
        .filter((l) => l !== null && l !== undefined)
        .map((l) =>
          (isDict(l)
            ? Object.entries(l)
                .map(([k, v]) => `${k}: ${String(v)}`)
                .join('\n')
            : String(l)
          ).trimEnd(),
        );
    const alpine = /alpine|busybox/.test(JSON.stringify(out.image ?? ''));
    const step = (script: string[]) => {
      const run = script.join('\n');
      if (run.includes('${{'))
        notes.todo(`${at}.script`, 'Its script has a `${{`, which Forgust reads as an expression.');
      if (/\$\[\[/.test(run)) notes.todo(`${at}.script`, 'Its script has a `$[[ input ]]` of GitLab: write its value.');
      if (/(^|[\s;&|(])docker (compose|build|buildx|run|push|pull|login)\b/m.test(run)) {
        notes.todo(
          `${at}.script`,
          'Jobs have no Docker daemon: build images with a tool that needs none, such as Buildah or Kaniko.',
        );
      }

      return {
        run: script.length > 1 && !run.endsWith('\n') ? `${run}\n` : run,
        ...(needsBash(run, alpine) ? { shell: 'bash' } : {}),
      };
    };
    // one shell for both, as in GitLab: a `cd` or an `export` of the first holds in the second
    const script = [...lines(raw.before_script), ...lines(raw.script)];
    out.steps = [step(script.length > 0 ? script : ['true'])];
    if (!('script' in raw) && Array.isArray(raw.run))
      notes.todo(`${at}.run`, 'GitLab’s `run:` steps aren’t converted: write them in `steps:`.');
    const after = lines(raw.after_script);
    if (after.length > 0) out.after = [step(after)];
  }

  private leftovers(raw: Dict, at: string) {
    const gone = ['hooks', 'identity', 'dast_configuration'].filter((k) => k in raw);
    if (gone.length > 0) this.notes.todo(at, `Removed ${code(gone)}, which Forgust doesn’t have.`);
  }

  /** `interruptible:` jobs: a newer pipeline of the ref takes the place of the one that runs. */
  private interruptible(jobs: Job[], out: Dict) {
    const some = jobs.filter((j) => j.raw.interruptible === true);
    if (some.length === 0) return;
    if (some.length < jobs.length) {
      this.notes.todo(
        'interruptible',
        'Only some jobs are `interruptible`: add a `concurrency:` with `cancel-in-progress: true` to these, each with a group of its own, or to the workflow if they all may be cancelled.',
      );

      return;
    }
    out.concurrency = { group: `ci-${wrap('github.ref')}`, 'cancel-in-progress': true };
  }

  /** What every job has goes to `defaults:`. */
  private shareDefaults(jobs: Dict, out: Dict) {
    const all = Object.values(jobs).filter(isDict);
    const defaults: Dict = {};
    if (all.length > 1) {
      for (const key of ['image', 'runs-on']) {
        const counts = new Map<string, number>();
        for (const job of all)
          if (key in job) counts.set(JSON.stringify(job[key]), (counts.get(JSON.stringify(job[key])) ?? 0) + 1);
        const [most, count] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
        // a job without one must stay so
        if (count < 2 || most.includes('matrix.') || all.some((job) => !(key in job))) continue;
        defaults[key] = JSON.parse(most);
        for (const job of all) if (JSON.stringify(job[key]) === most) delete job[key];
      }
    }
    if (Object.keys(defaults).length > 0) out.defaults = defaults;
  }
}

// ---- conditions, for one event at a time

/** What is known of a pipeline from the event that starts it. */
type Facts = { event: EventName; branches?: string[] };

/** `!e`, with the comparisons turned over. */
function negate(e: Expr): Expr {
  if (e.type === 'and') return or(negate(e.a), negate(e.b));
  if (e.type === 'or') return and(negate(e.a), negate(e.b));

  return not(e);
}

/** What is left of `e` once the event is known. */
function assume(e: Expr, facts: Facts): Expr {
  const { event, branches } = facts;
  const refType = event === 'tag' ? 'tag' : event === 'manual' ? undefined : 'branch';

  return mapExpr(e, (x) => {
    if (x.type === 'context') {
      const name = x.path.join('.');
      if (name === 'github.event_name') return literal(event);
      if (name === 'github.ref_type' && refType) return literal(refType);
      if ((name === 'github.base_ref' || name === 'github.head_ref') && event !== 'merge_request') return literal('');
      if (x.path[0] === 'inputs' && event !== 'manual') return literal('');

      return x;
    }
    if (x.type === 'and') return and(x.a, x.b);
    if (x.type === 'or') return x.a.type === 'literal' && x.a.value === '' ? x.b : or(x.a, x.b);
    if (x.type === 'not') return not(x.a);
    if (x.type !== 'compare' || x.b.type !== 'literal') return x;
    if (x.a.type === 'literal') return literal((String(x.a.value) === String(x.b.value)) === (x.op === '=='));
    if (x.a.type === 'context' && x.a.path.join('.') === 'github.ref') {
      const ref = String(x.b.value);
      const possible = ref.startsWith('refs/tags/')
        ? refType !== 'branch'
        : refType !== 'tag' && (!branches || branches.includes(ref.slice('refs/heads/'.length)));
      if (!possible) return literal(x.op !== '==');
      if (branches?.length === 1) return literal(x.op === '==');
    }

    return x;
  });
}

/** Whether `e` holds for sure, or, with `maybe`, whether it can. */
function holds(e: Expr, maybe = false): boolean {
  return e.type === 'literal' ? Boolean(e.value) : maybe;
}

/** The shortest of `e` and what is left of it when every event leaves the same. */
function simplest(e: Expr, reached: Facts[]): Expr {
  const left = new Map(reached.map((facts) => assume(e, facts)).map((x) => [printExpr(x), x]));
  if (left.size === 1) return [...left.values()][0];
  // comparisons that give the same for every event that starts the workflow
  return mapExpr(e, (x) => {
    if (x.type === 'and') return and(x.a, x.b);
    if (x.type === 'or') return or(x.a, x.b);
    if (x.type !== 'compare') return x;
    const values = new Set(reached.map((facts) => printExpr(assume(x, facts))));

    return values.size === 1 && (values.has('true') || values.has('false')) ? literal(values.has('true')) : x;
  });
}

/** The branches `e` is for, when it names them all. */
function branchesOf(e: Expr): string[] | undefined {
  if (e.type === 'or') {
    const [a, b] = [branchesOf(e.a), branchesOf(e.b)];

    return a && b ? [...a, ...b] : undefined;
  }
  if (e.type === 'and') return branchesOf(e.a) ?? branchesOf(e.b);
  let branches: string[] | undefined;
  if (e.type === 'compare' && e.op === '==') {
    walk(e, (x) => {
      if (x.type === 'literal' && String(x.value).startsWith('refs/heads/'))
        branches = [String(x.value).slice('refs/heads/'.length)];
    });
  }

  return branches;
}

// ---- small things

/** Mappings merged key by key, as `extends:` does; the rest is replaced. */
function merge(base: Dict, over: Dict): Dict {
  const out: Dict = { ...base };
  for (const [key, value] of Object.entries(over)) {
    const old = out[key];
    out[key] = isDict(old) && isDict(value) && !(referenceKey in value) ? merge(old, value) : value;
  }

  return out;
}

const pick = (from: Dict, keys: string[]): Dict =>
  Object.fromEntries(keys.filter((k) => k in from).map((k) => [k, from[k]]));
const unquote = (text: string) => (/^["']/.test(text) ? text.slice(1, -1) : text);
const code = (names: string[]) => names.map((n) => `\`${n}\``).join(', ');

/** A `.gitlab-ci.yml`, as a workflow of `.forgust/workflows`. */
export function convertGitLab(source: string, options: ConvertOptions): Conversion {
  const { root } = readYaml(source);
  const converter = new GitLabConverter(root, options);
  const out = converter.convert();

  return { file: 'ci.yml', yaml: writeYaml(out), notes: converter.notes.sorted() };
}
