export type Source = 'github' | 'gitlab';

/** `todo`: the workflow needs a hand there. `info`: written another way, to read over. */
export type Note = { level: 'todo' | 'info'; at: string; message: string };

export type ConvertOptions = {
  /** What `$CI_DEFAULT_BRANCH` stands for: Forgust's expressions don't know it. */
  defaultBranch: string;
};

export type Conversion = { file: string; yaml: string; notes: Note[] };

/** The notes of a conversion, each said once. */
export class Notes {
  readonly list: Note[] = [];

  todo(at: string, message: string) {
    this.add('todo', at, message);
  }

  info(at: string, message: string) {
    this.add('info', at, message);
  }

  private add(level: Note['level'], at: string, message: string) {
    if (!this.list.some((n) => n.at === at && n.message === message)) this.list.push({ level, at, message });
  }

  /** What needs a hand first; the same thing said of several places, once. */
  sorted(): Note[] {
    const said = new Map<string, { note: Note; places: string[] }>();
    for (const note of this.list) {
      const key = `${note.level} ${note.message}`;
      const same = said.get(key);
      if (same) same.places.push(note.at);
      else said.set(key, { note, places: [note.at] });
    }
    const all = [...said.values()].map(({ note, places }) => ({
      ...note,
      at: places.length > 3 ? `${places.slice(0, 2).join(', ')} and ${places.length - 2} more` : places.join(', '),
    }));

    return [...all.filter((n) => n.level === 'todo'), ...all.filter((n) => n.level === 'info')];
  }
}

/** The file can't be converted at all; its message is for the reader. */
export class ConvertError extends Error {}

export type Dict = Record<string, unknown>;

export function isDict(value: unknown): value is Dict {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** One value or a list of them, as a list. */
export function toList(value: unknown): unknown[] {
  if (value === undefined || value === null) return [];

  return Array.isArray(value) ? value : [value];
}

export const toStrings = (value: unknown) =>
  toList(value)
    .filter((v) => !isDict(v) && !Array.isArray(v))
    .map(String);

/** An id Forgust takes for a job: a letter or `_`, then letters, digits, `-` and `_`. */
export function toId(name: string, taken: Iterable<string> = []): string {
  const ascii = name.normalize('NFKD').replace(/[^\w-]+/g, '-');
  const trimmed = ascii.replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '') || 'job';
  const base = (/^[A-Za-z_]/.test(trimmed) ? trimmed : `job-${trimmed}`).slice(0, 90);
  const used = new Set(taken);
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;

  return id;
}

/** `1h 30m`, `3 mins 4 sec`: what both forges and Forgust read. */
export function isDuration(text: string): boolean {
  return /^(\s*\d+\s*(ms|s|secs?|seconds?|m|mins?|minutes?|h|hrs?|hours?|d|days?|w|weeks?|mo|months?|y|years?)\b)+\s*$/.test(
    text.replace(/(\d)\s*([a-z]+)(?=\d)/g, '$1$2 '),
  );
}

/** A path of the workspace: neither absolute, nor in the home folder, nor above. */
export function inWorkspace(path: string): boolean {
  return !/^[/~$]/.test(path) && !path.split('/').includes('..');
}

/** Whether a script needs bash rather than the image's `sh`: Alpine's knows more of it than Debian's. */
export function needsBash(script: string, alpine = false): boolean {
  if (/<\(|<<<|\$\{\w+(\[|\^|,)|\w+=\(|\bshopt\b|\bdeclare\b|\bmapfile\b|^\s*function \w/m.test(script)) return true;

  return !alpine && /\[\[ |\bpipefail\b|\$\{\w+(\/|:\s*[\d$]|:\s+-\d)|&>|(^|\s)source /m.test(script);
}
