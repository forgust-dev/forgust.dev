import { convertGitHub } from './github';
import { convertGitLab } from './gitlab';
import type { Conversion, ConvertOptions, Source } from './shared';

export { type Conversion, ConvertError, type Note, type Source } from './shared';

/** The forge a file is written for, from the keys only one of them has. */
export function detectSource(source: string): Source | undefined {
  if (/^["']?(jobs|on)["']?\s*:/m.test(source)) return 'github';
  if (/^(stages|include|default|workflow|before_script|image|variables)\s*:/m.test(source)) return 'gitlab';

  return /^\s+-?\s*(script|extends|stage)\s*:/m.test(source) ? 'gitlab' : undefined;
}

/** Converts a CI file into a Forgust workflow. Throws a `ConvertError` when there is nothing to convert. */
export function convert(from: Source, source: string, options: ConvertOptions): Conversion {
  return from === 'github' ? convertGitHub(source, options) : convertGitLab(source, options);
}
