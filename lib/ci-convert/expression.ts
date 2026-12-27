/**
 * `${{ }}` expressions: GitHub's syntax, which Forgust shares (forgust-expr). The converter reads them to
 * rename what differs, and to split those that mix what is known when the pipeline is created (`github`,
 * `matrix`...) with what only the runner knows (`steps`, `secrets`...): Forgust refuses these.
 */
export type Literal = string | number | boolean | null;
export type CompareOp = '==' | '!=' | '<' | '<=' | '>' | '>=';

export type Expr =
  | { type: 'literal'; value: Literal }
  /** `github.ref`, `matrix['os']`: the context's name first. `*` is a filter (`needs.*.result`). */
  | { type: 'context'; path: string[] }
  | { type: 'not'; a: Expr }
  | { type: 'compare'; op: CompareOp; a: Expr; b: Expr }
  | { type: 'and' | 'or'; a: Expr; b: Expr }
  | { type: 'call'; name: string; args: Expr[] };

export const literal = (value: Literal): Expr => ({ type: 'literal', value });
export const context = (...path: string[]): Expr => ({ type: 'context', path });
export const call = (name: string, ...args: Expr[]): Expr => ({ type: 'call', name, args });
export const compare = (a: Expr, op: CompareOp, b: Expr | string): Expr => ({
  type: 'compare',
  op,
  a,
  b: typeof b === 'string' ? literal(b) : b,
});

const isTrue = (e: Expr) => e.type === 'literal' && e.value === true;
const isFalse = (e: Expr) => e.type === 'literal' && e.value === false;

/** `a && b`, without what changes nothing. */
export function and(a: Expr, b: Expr): Expr {
  if (isTrue(a) || isFalse(b)) return b;
  if (isTrue(b) || isFalse(a)) return a;

  return printExpr(a) === printExpr(b) ? a : { type: 'and', a, b };
}

/** `a || b`, without what changes nothing. */
export function or(a: Expr, b: Expr): Expr {
  if (isFalse(a) || isTrue(b)) return b;
  if (isFalse(b) || isTrue(a)) return a;

  // `a || !a && b`
  if (b.type === 'and' && printExpr(b.a) === printExpr(not(a))) return or(a, b.b);

  return printExpr(a) === printExpr(b) ? a : { type: 'or', a, b };
}

export function not(a: Expr): Expr {
  if (a.type === 'literal') return literal(!a.value);
  if (a.type === 'not') return a.a;
  if (a.type === 'compare' && a.op === '==') return { ...a, op: '!=' };
  if (a.type === 'compare' && a.op === '!=') return { ...a, op: '==' };

  return { type: 'not', a };
}

// ---- reading

const tokenPattern =
  /\s*(?:('(?:[^']|'')*')|(-?(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?))|([A-Za-z_][\w-]*)|(==|!=|<=|>=|&&|\|\||[<>!().[\],*]))/y;

type Token = { kind: 'string' | 'number' | 'name' | 'symbol'; text: string };

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  const end = source.trimEnd().length;
  let at = 0;
  while (at < end) {
    tokenPattern.lastIndex = at;
    const match = tokenPattern.exec(source);
    if (!match) throw new Error(`unexpected \`${source.slice(at).trim()[0]}\``);
    at = tokenPattern.lastIndex;
    const [, string, number, name, symbol] = match;
    if (string !== undefined) tokens.push({ kind: 'string', text: string.slice(1, -1).replaceAll("''", "'") });
    else if (number !== undefined) tokens.push({ kind: 'number', text: number });
    else if (name !== undefined) tokens.push({ kind: 'name', text: name });
    else tokens.push({ kind: 'symbol', text: symbol });
  }

  return tokens;
}

/** Reads the inside of `${{ }}`. Throws on what isn't an expression, or one Forgust has no equivalent for. */
export function parseExpr(source: string): Expr {
  const tokens = tokenize(source);
  let at = 0;

  const eat = (...symbols: string[]) => {
    const token = tokens[at];
    if (token?.kind !== 'symbol' || !symbols.includes(token.text)) return undefined;
    at++;

    return token.text;
  };
  const expect = (symbol: string) => {
    if (!eat(symbol)) throw new Error(`a \`${symbol}\` is missing`);
  };

  function orLevel(): Expr {
    let e = andLevel();
    while (eat('||')) e = { type: 'or', a: e, b: andLevel() };

    return e;
  }
  function andLevel(): Expr {
    let e = equalLevel();
    while (eat('&&')) e = { type: 'and', a: e, b: equalLevel() };

    return e;
  }
  function equalLevel(): Expr {
    let e = orderLevel();
    for (let op = eat('==', '!='); op; op = eat('==', '!=')) e = compare(e, op as CompareOp, orderLevel());

    return e;
  }
  function orderLevel(): Expr {
    let e = unary();
    for (let op = eat('<', '<=', '>', '>='); op; op = eat('<', '<=', '>', '>='))
      e = compare(e, op as CompareOp, unary());

    return e;
  }
  function unary(): Expr {
    if (eat('!')) return { type: 'not', a: unary() };
    const e = primary();
    for (;;) {
      const access = eat('.', '[');
      if (!access) return e;
      if (e.type !== 'context') throw new Error('a function’s result has no properties here');
      const token = tokens[at++];
      if (!token || (token.kind === 'symbol' && token.text !== '*')) throw new Error('a name is missing');
      if (access === '[') {
        if (token.kind === 'name') throw new Error('an index is written out, not computed');
        expect(']');
      }
      e.path.push(token.text);
    }
  }
  function primary(): Expr {
    if (eat('(')) {
      const e = orLevel();
      expect(')');

      return e;
    }
    const token = tokens[at++];
    if (!token) throw new Error('the expression ends too early');
    if (token.kind === 'string') return literal(token.text);
    if (token.kind === 'number') return literal(Number(token.text));
    if (token.kind === 'symbol') throw new Error(`unexpected \`${token.text}\``);
    if (token.text === 'true' || token.text === 'false') return literal(token.text === 'true');
    if (token.text === 'null') return literal(null);
    if (!eat('(')) return context(token.text);
    const args: Expr[] = [];
    if (!eat(')')) {
      do args.push(orLevel());
      while (eat(','));
      expect(')');
    }

    return call(token.text, ...args);
  }

  const e = orLevel();
  if (at < tokens.length) throw new Error(`unexpected \`${tokens[at].text}\``);

  return e;
}

// ---- writing

const levels = { or: 1, and: 2, compare: 3, not: 4 };

export function printExpr(e: Expr, level = 0): string {
  const own = e.type in levels ? levels[e.type as keyof typeof levels] : 5;
  const text = (() => {
    switch (e.type) {
      case 'literal':
        return typeof e.value === 'string' ? `'${e.value.replaceAll("'", "''")}'` : String(e.value);
      case 'context':
        return e.path.map((p, i) => (i === 0 ? p : /^([A-Za-z_][\w-]*|\*)$/.test(p) ? `.${p}` : `['${p}']`)).join('');
      case 'not':
        return `!${printExpr(e.a, own)}`;
      case 'compare':
        return `${printExpr(e.a, own + 1)} ${e.op} ${printExpr(e.b, own + 1)}`;
      case 'and':
        return `${printExpr(e.a, own)} && ${printExpr(e.b, own)}`;
      case 'or':
        return `${printExpr(e.a, own)} || ${printExpr(e.b, own)}`;
      case 'call':
        return `${e.name}(${e.args.map((a) => printExpr(a)).join(', ')})`;
    }
  })();

  return own < level ? `(${text})` : text;
}

// ---- looking into

export function walk(e: Expr, visit: (e: Expr) => void) {
  visit(e);
  if (e.type === 'not') walk(e.a, visit);
  else if (e.type === 'compare' || e.type === 'and' || e.type === 'or') {
    walk(e.a, visit);
    walk(e.b, visit);
  } else if (e.type === 'call') for (const a of e.args) walk(a, visit);
}

/** `e` with its parts replaced, the innermost first. */
export function mapExpr(e: Expr, change: (e: Expr) => Expr): Expr {
  switch (e.type) {
    case 'not':
      return change({ ...e, a: mapExpr(e.a, change) });
    case 'compare':
    case 'and':
    case 'or':
      return change({ ...e, a: mapExpr(e.a, change), b: mapExpr(e.b, change) });
    case 'call':
      return change({ ...e, args: e.args.map((a) => mapExpr(a, change)) });
    default:
      return change(e);
  }
}

const runtimeContexts = ['steps', 'env', 'job', 'secrets', 'runner', 'needs'];
const statusFunctions = ['success', 'failure', 'always', 'cancelled'];

/** The status function `e` is a call of, if it is one. */
export function statusOf(e: Expr): string | undefined {
  return e.type === 'call' && statusFunctions.includes(e.name) ? e.name : undefined;
}

/** When Forgust can evaluate `e`: at the pipeline's creation, while the job runs, any time, or never as it is. */
export function momentOf(e: Expr): 'any' | 'creation' | 'runtime' | 'mixed' {
  let creation = false;
  let runtime = false;
  walk(e, (x) => {
    if (statusOf(x)) runtime = true;
    else if (x.type === 'context') {
      if (runtimeContexts.includes(x.path[0]) || (x.path[0] === 'github' && x.path[1] === 'token')) runtime = true;
      else creation = true;
    } else if (x.type === 'call' && x.name === 'matches') creation = true;
  });
  if (creation && runtime) return 'mixed';

  return creation ? 'creation' : runtime ? 'runtime' : 'any';
}

const booleanCalls = ['contains', 'startsWith', 'endsWith', 'matches', ...statusFunctions];

/** Whether `e` gives true or false, whatever its operands. */
export function isBoolean(e: Expr): boolean {
  if (e.type === 'literal') return typeof e.value === 'boolean';
  if (e.type === 'and' || e.type === 'or') return isBoolean(e.a) && isBoolean(e.b);

  return e.type === 'not' || e.type === 'compare' || (e.type === 'call' && booleanCalls.includes(e.name));
}

/** The operands of a chain of `&&`. */
export function conjuncts(e: Expr): Expr[] {
  return e.type === 'and' ? [...conjuncts(e.a), ...conjuncts(e.b)] : [e];
}

// ---- texts with expressions in them

export type Part = { text: string } | { source: string };

/** Splits a text at its `${{ }}`. */
export function splitTemplate(text: string): Part[] {
  const parts: Part[] = [];
  let rest = text;
  for (let start = rest.indexOf('${{'); start !== -1; start = rest.indexOf('${{')) {
    // the `}}` outside of its strings
    const inside = /^(?:'[^']*'|[^'}]|\}(?!\}))*/.exec(rest.slice(start + 3))?.[0] ?? '';
    const end = start + 3 + inside.length;
    if (!rest.startsWith('}}', end)) break;
    if (start > 0) parts.push({ text: rest.slice(0, start) });
    parts.push({ source: inside.trim() });
    rest = rest.slice(end + 2);
  }
  if (rest) parts.push({ text: rest });

  return parts;
}

export const wrap = (source: string) => `\${{ ${source} }}`;
