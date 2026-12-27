import {
  Document,
  isAlias,
  isMap,
  isScalar,
  isSeq,
  type Node,
  parseAllDocuments,
  Scalar,
  visit,
  YAMLMap,
  YAMLSeq,
} from 'yaml';
import { ConvertError, type Dict, isDict } from './shared';

/**
 * Plain values, easy to change, that remember the YAML they were read from: written again, they keep its
 * comments, its blank lines and its `{ flow }` style.
 */
const origins = new WeakMap<object, Node>();
/** The keys of a mapping that were renamed: the new one, and the one it has in the source. */
const renames = new WeakMap<object, Map<string, string>>();

/** The key a `!reference [job, script]` is read under. */
export const referenceKey = '!reference';

/**
 * `doc`'s values. Anchors are written out, so that a change in one place doesn't change the others, within
 * `room`: a few lines of nested aliases can stand for billions.
 */
function readNode(node: unknown, doc: Document, room = { left: 200_000 }): unknown {
  if (room.left-- < 0) throw new ConvertError('Its anchors are nested too deeply to be written out.');
  if (isAlias(node)) return readNode(node.resolve(doc), doc, room);
  if (isMap(node)) {
    const out: Dict = {};
    origins.set(out, node);
    const merged: Dict = {};
    for (const { key, value } of node.items) {
      const name = isScalar(key) ? String(key.value) : String(key);
      const read = readNode(value, doc, room);
      if (!isMergeKey(key)) out[name] = read;
      // the first of a list of merged mappings wins
      else
        for (const from of [read].flat())
          if (isDict(from)) for (const [k, v] of Object.entries(from)) if (!(k in merged)) merged[k] = v;
    }
    for (const [k, v] of Object.entries(merged)) if (!(k in out)) out[k] = v;

    return out;
  }
  if (isSeq(node)) {
    const out = node.items.map((item) => readNode(item, doc, room));
    origins.set(out, node);

    return out;
  }

  return isScalar(node) ? node.value : null;
}

const isMergeKey = (key: unknown) => isScalar(key) && (key.value === '<<' || typeof key.value === 'symbol');

/** Reads one YAML file, which must be a mapping. */
export function readYaml(source: string): { root: Dict; comment?: string } {
  const docs = parseAllDocuments(source, { uniqueKeys: false, logLevel: 'silent' });
  // GitLab's `spec:` header is a document of its own, before the jobs
  const header = docs.length > 1 && isMap(docs[0].contents) && docs[0].contents.has('spec');
  const doc = docs[header ? 1 : 0] ?? new Document(null);
  const [error] = doc.errors;
  if (error) throw new ConvertError(`This isn’t valid YAML. ${error.message.split('\n')[0].replace(/:$/, '')}`);

  visit(doc, {
    Seq(_, node) {
      if (node.tag !== referenceKey) return undefined;
      const map = new YAMLMap();
      node.tag = undefined;
      map.set(referenceKey, node);

      return map;
    },
  });

  const root = readNode(doc.contents, doc as unknown as Document);
  if (!isDict(root)) throw new ConvertError('A CI file is a mapping, with keys such as `jobs:` or `script:`.');

  if (header) root.spec = {};

  return { root, comment: doc.commentBefore ?? undefined };
}

/** Gives a key another name, and another value if there is one, at the same place. */
export function rename(map: Dict, from: string, to: string, value: unknown = map[from]) {
  if (!(from in map)) return;
  const entries = Object.entries(map).filter(([key]) => key === from || key !== to);
  const names = renames.get(map) ?? new Map<string, string>();
  names.set(to, names.get(from) ?? from);
  renames.set(map, names);
  for (const key of Object.keys(map)) delete map[key];
  for (const [key, old] of entries) map[key === from ? to : key] = key === from ? value : old;
}

/** Has `to` written with the comments and the style of `from`, which it takes the place of. */
export function takeOrigin<T extends object>(from: object, to: T): T {
  const node = origins.get(from);
  if (node) origins.set(to, node);
  const names = renames.get(from);
  if (names) renames.set(to, names);

  return to;
}

function copyComments(from: Node | null | undefined, to: Node) {
  if (!from) return;
  to.commentBefore = from.commentBefore;
  to.comment = from.comment;
  to.spaceBefore = from.spaceBefore;
}

/** A list, written `[a, b]` next to mappings' `{ a: b }`. */
class PlainSeq extends YAMLSeq {
  toString(...[ctx, ...rest]: Parameters<YAMLSeq['toString']>) {
    return super.toString(ctx && { ...ctx, flowCollectionPadding: '' }, ...rest);
  }
}

class PlainMap extends YAMLMap {
  toString(...[ctx, ...rest]: Parameters<YAMLMap['toString']>) {
    return super.toString(ctx && { ...ctx, flowCollectionPadding: ' ' }, ...rest);
  }
}

function writeNode(value: unknown): Node {
  if (Array.isArray(value)) {
    const seq = new PlainSeq();
    const origin = origins.get(value);
    const source = isSeq(origin) ? origin : undefined;
    copyComments(source, seq);
    seq.flow = source?.flow ?? (value.length > 0 && value.every((v) => typeof v !== 'object' && String(v).length < 24));
    for (const item of value) {
      const node = writeNode(item);
      const old = source?.items.find((i) => isScalar(i) && i.value === item);
      if (isScalar(node) && isScalar(old)) {
        copyComments(old, node);
        node.type = old.type;
      }
      seq.items.push(node);
    }

    return seq;
  }
  if (isDict(value)) {
    const map = new PlainMap();
    const origin = origins.get(value);
    const source = isMap(origin) ? origin : undefined;
    const names = renames.get(value);
    copyComments(source, map);
    if (source?.flow) map.flow = true;
    for (const [name, item] of Object.entries(value)) {
      if (item === undefined) continue;
      const key = new Scalar(name);
      const wanted = names?.get(name) ?? name;
      const pair = source?.items.find((p) => isScalar(p.key) && String(p.key.value) === wanted);
      copyComments(pair?.key as Node, key);
      const node = writeNode(item);
      if (isScalar(node) && isScalar(pair?.value)) {
        copyComments(pair.value, node);
        // `|` and quotes, as they were
        if (pair.value.value === item) node.type = pair.value.type;
      }
      map.add({ key, value: node });
    }

    return map;
  }

  return new Scalar(value);
}

/** Writes `root` as a YAML file. */
export function writeYaml(root: Dict, comment?: string): string {
  const doc = new Document();
  doc.contents = writeNode(root) as typeof doc.contents;
  if (comment) doc.commentBefore = comment;
  visit(doc, (_, node) => {
    // an empty value, as `push:`, reads better than `push: null`
    if (isScalar(node) && node.value === null) node.source = '';

    return isAlias(node) ? visit.REMOVE : undefined;
  });

  return doc.toString({ lineWidth: 0, nullStr: '', singleQuote: true, flowCollectionPadding: true });
}
