// Checks the rendered cards:
// - every SVG parses and rasterises (librsvg through sharp; it rejects malformed XML),
// - GitHub image rules: no scripts, no event handlers, no <a>, no foreignObject,
//   no outside files (only same-document #refs and data: URIs),
// - each card has a light and a dark version and README.md points at existing files.
//
//   node profile/check.mjs [--png]   (--png also writes static snapshots to .preview/png/)
import { readFile, readdir, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const cardsDir = path.join(here, 'cards');
const writePng = process.argv.includes('--png');
const problems = [];
const fail = (file, msg) => problems.push(`${file}: ${msg}`);

const files = (await readdir(cardsDir)).filter((f) => f.endsWith('.svg')).sort();
if (!files.length) fail('profile/cards', 'no SVG files');
if (writePng) await mkdir(path.join(root, '.preview', 'png'), { recursive: true });

for (const f of files) {
  const svg = await readFile(path.join(cardsDir, f), 'utf8');
  if (!svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')) fail(f, 'does not start with an <svg> root in the SVG namespace');
  if (/<script\b/i.test(svg)) fail(f, 'contains <script>');
  if (/\son[a-z]+\s*=/i.test(svg)) fail(f, 'contains an event handler attribute');
  if (/<a\b/i.test(svg)) fail(f, 'contains <a> (links belong in README.md)');
  if (/<foreignObject\b/i.test(svg)) fail(f, 'contains <foreignObject>');
  if (/<image\b/i.test(svg)) fail(f, 'contains <image>');
  for (const m of svg.matchAll(/\b(?:href|xlink:href)\s*=\s*"([^"]*)"/g)) {
    if (!m[1].startsWith('#')) fail(f, `outside reference ${m[1].slice(0, 60)}`);
  }
  for (const m of svg.matchAll(/url\(\s*([^)]*)\)/g)) {
    const u = m[1].replace(/^["']|["']$/g, '');
    if (!u.startsWith('#') && !u.startsWith('data:')) fail(f, `outside url(${u.slice(0, 60)})`);
  }
  if (/@import/i.test(svg)) fail(f, 'contains @import');
  if (!/<title id="[^"]+">[^<]+<\/title>/.test(svg)) fail(f, 'missing <title>');
  if (!/@media \(prefers-reduced-motion:reduce\)/.test(svg)) fail(f, 'missing reduced-motion rule');
  if (!/@font-face\{font-family:"JBM"/.test(svg) && /<text\b/.test(svg)) fail(f, 'text without the embedded font');
  // Every id referenced must exist.
  const ids = new Set([...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of svg.matchAll(/(?:href="#|url\(#)([^")]+)/g)) if (!ids.has(m[1])) fail(f, `reference to missing id #${m[1]}`);
  const size = Buffer.byteLength(svg);
  if (size > 1024 * 1024) fail(f, `too big (${size} bytes)`);
  try {
    const img = sharp(Buffer.from(svg), { density: 72 });
    const meta = await img.metadata();
    if (!meta.width || !meta.height) fail(f, 'no size after parsing');
    if (writePng) await img.png().toFile(path.join(root, '.preview', 'png', f.replace(/\.svg$/, '.png')));
  } catch (err) {
    fail(f, `does not parse: ${err.message.split('\n')[0]}`);
  }
}

// Pairs.
const names = new Set(files.map((f) => f.replace(/-(light|dark)\.svg$/, '')));
for (const n of names) {
  for (const mode of ['light', 'dark']) if (!files.includes(`${n}-${mode}.svg`)) fail(`${n}`, `missing ${mode} version`);
}

// README references and alt text.
const readme = await readFile(path.join(root, 'README.md'), 'utf8');
for (const m of readme.matchAll(/(?:src|srcset)="([^"]+)"/g)) {
  try {
    await stat(path.join(root, m[1]));
  } catch {
    fail('README.md', `points at missing ${m[1]}`);
  }
}
for (const m of readme.matchAll(/<img\b[^>]*>/g)) {
  if (!/\salt="[^"]+"/.test(m[0])) fail('README.md', `image without alt text: ${m[0].slice(0, 80)}`);
}

if (problems.length) {
  console.error(`check: ${problems.length} problem(s)\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`check: ${files.length} SVG files OK (${names.size} cards x light/dark), README.md OK${writePng ? ', PNG snapshots in .preview/png/' : ''}`);
