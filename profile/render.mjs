// Draws every card twice (light and dark) into profile/cards/ and writes README.md.
// Also writes .preview/index.html (git-ignored) for a local look at both themes.
//
//   node profile/render.mjs
//
// Data comes from profile/data/github.json (see fetch.mjs). Without it the cards
// that show numbers use sample data and say "Sample data" on the card.
// Set PROFILE_REQUIRE_DATA=1 to fail instead (used by the workflow).
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { theme, MODES } from './lib/theme.mjs';
import { loadData, languageSquares, fmtNum, streaks, fmtRange } from './lib/data.mjs';
import { avatarGrid } from './lib/avatar.mjs';
import { header } from './lib/cards/header.mjs';
import { about } from './lib/cards/about.mjs';
import { stack } from './lib/cards/stack.mjs';
import { stats } from './lib/cards/stats.mjs';
import { languages } from './lib/cards/languages.mjs';
import { streak } from './lib/cards/streak.mjs';
import { projectsHeading, projectCard } from './lib/cards/projects.mjs';
import { linkButton } from './lib/cards/links.mjs';
import { footer } from './lib/cards/footer.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const config = JSON.parse(await readFile(path.join(here, 'config.json'), 'utf8'));
const data = await loadData(path.join(here, 'data', 'github.json'));

if (data.sample && process.env.PROFILE_REQUIRE_DATA === '1') {
  console.error('render: profile/data/github.json is missing and PROFILE_REQUIRE_DATA=1, refusing to draw sample data.');
  process.exit(1);
}

const avatarCfg = config.avatar ?? {};
const avatar = await avatarGrid(path.join(here, avatarCfg.file ?? 'avatar.jpg'), avatarCfg);
const langRows = languageSquares(data.languages ?? []);

// The README layout: rows of cards. Widths follow GitHub's README column.
const sampleNote = data.sample ? ' (sample data)' : '';
const count = (n, one, many = `${one}s`) => `${fmtNum(n)} ${n === 1 ? one : many}`;
const { current, longest } = streaks(data.calendar.days);
const rows = [
  [{ name: 'header', build: header, width: '100%', alt: `${config.name}: ${config.role}. ${config.location}.` }],
  [{ name: 'about', build: about, width: '100%', alt: `About: ${config.about.map((a) => `${a.message} (${a.date})`).join('; ')}` }],
  [{ name: 'stack', build: stack, width: '100%', alt: `Stack: ${config.stack.map((s) => s.name).join(', ')}` }],
  [
    {
      name: 'stats',
      build: stats,
      width: '49%',
      alt: `GitHub stats${sampleNote}: ${count(data.totals.commits, 'commit')}, ${count(data.totals.pullRequests, 'pull request')}, ${count(data.totals.issues, 'issue')}, ${count(data.totals.stars, 'star')}, ${count(data.totals.repos, 'public repository', 'public repositories')}`,
    },
    {
      name: 'languages',
      build: languages,
      width: '49%',
      alt: `Languages${sampleNote}: ${langRows.map((r) => `${r.name} ${r.squares}%`).join(', ')}`,
    },
  ],
  [
    {
      name: 'streak',
      build: streak,
      width: '100%',
      alt:
        `Contributions${sampleNote}: ${fmtNum(data.calendar.total)} in the last year; current streak ${count(current.length, 'day')}` +
        `${current.length ? ` (${fmtRange(data.calendar.days[current.start].date, data.calendar.days[current.end].date)})` : ''}; longest streak ${count(longest.length, 'day')}` +
        `${longest.length ? ` (${fmtRange(data.calendar.days[longest.start].date, data.calendar.days[longest.end].date)})` : ''}`,
    },
  ],
  [{ name: 'projects', build: projectsHeading, width: '100%', alt: 'Projects' }],
];
const projectCards = config.projects.map((project, index) => ({
  name: `project-${index + 1}`,
  build: (ctx) => projectCard({ ...ctx, project, index }),
  width: '49%',
  href: project.url,
  alt: `${project.name} — ${project.description} (${project.language}; ${project.tags.join(', ')})`,
}));
for (let i = 0; i < projectCards.length; i += 2) rows.push(projectCards.slice(i, i + 2));
const linkWidth = `${Math.floor(98 / Math.max(1, config.links.length))}%`;
rows.push(
  config.links.map((link, index) => ({
    name: `link-${index + 1}`,
    build: (ctx) => linkButton({ ...ctx, link, index }),
    width: linkWidth,
    href: link.url,
    alt: `${link.label}: ${link.handle}`,
  })),
);
rows.push([{ name: 'footer', build: footer, width: '100%', alt: 'git push origin main — Everything up-to-date' }]);

// Draw.
const cardsDir = path.join(here, 'cards');
await mkdir(cardsDir, { recursive: true });
const written = new Set();
let bytes = 0;
for (const mode of MODES) {
  const t = theme(mode, avatarCfg.shades ?? 7);
  for (const row of rows) {
    for (const item of row) {
      const card = item.build({ config, data, t, avatar, langRows });
      const svg = await card.render();
      const file = `${item.name}-${mode}.svg`;
      await writeFile(path.join(cardsDir, file), svg);
      written.add(file);
      bytes += Buffer.byteLength(svg);
    }
  }
}
// Remove cards that are no longer in the layout (e.g. a deleted project).
for (const f of await readdir(cardsDir)) {
  if (f.endsWith('.svg') && !written.has(f)) await rm(path.join(cardsDir, f));
}

// README.md
const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const picture = (item, indent) => {
  const pic =
    `<picture>` +
    `<source media="(prefers-color-scheme: dark)" srcset="profile/cards/${item.name}-dark.svg">` +
    `<source media="(prefers-color-scheme: light)" srcset="profile/cards/${item.name}-light.svg">` +
    `<img src="profile/cards/${item.name}-light.svg" width="${item.width}" alt="${escAttr(item.alt)}">` +
    `</picture>`;
  return indent + (item.href ? `<a href="${escAttr(item.href)}">${pic}</a>` : pic);
};
const readme = [
  `<!-- Generated by profile/render.mjs from profile/config.json. Edit the config, not this file. -->`,
  '',
  ...rows.flatMap((row) => ['<p align="center">', ...row.map((item) => picture(item, '  ')), '</p>', '']),
].join('\n');
await writeFile(path.join(root, 'README.md'), readme);

// Local preview page: the same layout, light and dark side by side at README width.
const previewRows = (mode) =>
  rows
    .map(
      (row) =>
        `<p>${row
          .map((item) => {
            const img = `<img src="../profile/cards/${item.name}-${mode}.svg" style="width:${item.width}" alt="${escAttr(item.alt)}">`;
            return item.href ? `<a href="${escAttr(item.href)}">${img}</a>` : img;
          })
          .join(' ')}</p>`,
    )
    .join('\n');
const preview = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Profile cards preview</title>
<style>
  :root { --readme: 830px; }
  body { margin: 0; font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #f6f8fa; color: #1f2328; }
  header { padding: 12px 20px; }
  main { display: flex; gap: 24px; padding: 0 20px 40px; align-items: flex-start; flex-wrap: wrap; }
  section { width: var(--readme); padding: 24px; border-radius: 6px; box-sizing: content-box; }
  section.light { background: #ffffff; border: 1px solid #d0d7de; }
  section.dark { background: #0d1117; border: 1px solid #30363d; color: #e6edf3; }
  section h2 { margin: 0 0 12px; font-size: 14px; font-weight: 600; }
  section p { text-align: center; margin: 0 0 16px; }
  section img { vertical-align: middle; }
  body.only-light section.dark, body.only-dark section.light { display: none; }
</style>
</head>
<body>
<header>Profile cards · README width ${'≈'}830px · <a href="?theme=light">light</a> · <a href="?theme=dark">dark</a> · <a href="?">both</a> · data: ${data.sample ? 'sample' : `fetched ${data.fetchedAt}`}</header>
<main>
<section class="light"><h2>Light</h2>
${previewRows('light')}
</section>
<section class="dark"><h2>Dark</h2>
${previewRows('dark')}
</section>
</main>
<script>
  const m = new URLSearchParams(location.search).get('theme');
  if (m === 'light' || m === 'dark') document.body.classList.add('only-' + m);
</script>
</body>
</html>
`;
await mkdir(path.join(root, '.preview'), { recursive: true });
await writeFile(path.join(root, '.preview', 'index.html'), preview);

console.log(
  `render: ${written.size} cards (${(bytes / 1024).toFixed(0)} KB), README.md, .preview/index.html · data: ${data.sample ? 'SAMPLE' : `fetched ${data.fetchedAt}`} · avatar foreground ${avatar.foreground}/${avatar.N * avatar.N} cells`,
);
