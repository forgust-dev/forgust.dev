/** The example log of the post on job logs: 5.5 MiB in frames of 1 MiB, as Forgust archives it. */

export const MiB = 1024 * 1024;

/**
 * What each frame holds of the log and what it compressed to: illustrative sizes, 13.8 times smaller in all,
 * as a verbose `cargo build` was measured.
 */
const sizes = [
  { len: MiB, compressed: 74_113 },
  { len: MiB, compressed: 79_402 },
  { len: MiB, compressed: 72_655 },
  { len: MiB, compressed: 77_904 },
  { len: MiB, compressed: 74_318 },
  { len: MiB / 2, compressed: 39_519 },
];

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/**
 * The frames with where they are: `start` in the log, `at` in the file. Neither is stored: a reader adds up
 * the sizes before a frame, as Forgust does from the table at the end of the file.
 */
export const frames = sizes.map((size, i) => ({
  ...size,
  start: sum(sizes.slice(0, i).map((s) => s.len)),
  at: sum(sizes.slice(0, i).map((s) => s.compressed)),
}));

export type Frame = (typeof frames)[number];

/** The log's size. */
export const logSize = sum(sizes.map((s) => s.len));

/** The compressed frames' size: where the table starts. */
export const framesSize = sum(sizes.map((s) => s.compressed));

/** The table, a skippable frame: 8 bytes of header, 8 per frame, 9 of footer. */
export const tableSize = 8 + 8 * frames.length + 9;

/** The frames that hold log bytes `start..end`. */
export function framesFor(start: number, end: number): Frame[] {
  return frames.filter((f) => f.start < end && f.start + f.len > start);
}

const number = new Intl.NumberFormat('en');

/** `74,113`, the same on the server and in the browser. */
export function formatNumber(value: number): string {
  return number.format(value);
}

/** `1 MiB`, `512 KiB`, `5.5 MiB`. */
export function formatSize(bytes: number): string {
  return bytes >= MiB ? `${number.format(bytes / MiB)} MiB` : `${number.format(Math.round(bytes / 1024))} KiB`;
}
