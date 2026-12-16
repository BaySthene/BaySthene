// JetBrains Mono (SIL OFL 1.1, see profile/fonts/OFL.txt), embedded as base64 WOFF2
// and cut down to the glyphs each card uses.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fonts');
const FILES = { 400: 'JetBrainsMono-Regular.ttf', 700: 'JetBrainsMono-Bold.ttf' };

// JetBrains Mono advance width is 600 units on a 1000 unit em.
export const CHAR_WIDTH = 0.6;

const cache = new Map();
const load = (w) => {
  if (!cache.has(w)) cache.set(w, readFile(path.join(dir, FILES[w])));
  return cache.get(w);
};

export async function embedFonts(glyphs) {
  const faces = [];
  for (const w of [400, 700]) {
    const chars = [...glyphs[w]].join('');
    if (!chars.trim()) continue;
    const sub = await subsetFont(await load(w), chars, { targetFormat: 'woff2' });
    faces.push(
      `@font-face{font-family:"JBM";font-weight:${w};font-style:normal;src:url(data:font/woff2;base64,${sub.toString('base64')}) format("woff2")}`,
    );
  }
  return faces.join('');
}
