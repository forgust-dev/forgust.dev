// Writes the smaller sizes of the screenshots in the built site, out/screenshots/<width>/<name>.webp, for
// the srcset of components/logo.tsx. Run after the build (`postbuild`): the repository keeps the full,
// lossless ones only.
import { mkdir, readdir } from 'node:fs/promises';
import sharp from 'sharp';
import widths from '../lib/screenshot-widths.json' with { type: 'json' };

const dir = 'out/screenshots';
const files = (await readdir(dir)).filter((file) => file.endsWith('.webp'));

for (const width of widths) {
  await mkdir(`${dir}/${width}`, { recursive: true });
  await Promise.all(
    files.map((file) => sharp(`${dir}/${file}`).resize(width).webp({ quality: 85 }).toFile(`${dir}/${width}/${file}`)),
  );
}
console.log(`${files.length} screenshots in ${widths.length} smaller sizes`);
