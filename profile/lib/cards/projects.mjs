// 7. Projects: a heading card, then one half-width card per project (each wrapped in a link).
import { Card, r2, heading, wrap, fitSize } from '../svg.mjs';
import { CHAR_WIDTH } from '../font.mjs';
import { languageColors } from './languages.mjs';

export function projectsHeading({ config, t }) {
  const W = 1280;
  const H = 96;
  const card = new Card({ id: 'projects', width: W, height: H, t, period: 12, title: `Projects: ${config.projects.map((p) => p.name).join(', ')}` });
  heading(card, 'projects', 'each card opens the project', { x: 32, y: 56 });
  // A short run of squares on the right, like a tiny contribution strip.
  const n = 24;
  const sq = 16;
  const x0 = W - 32 - n * (sq + 5) + 5;
  const parts = [];
  for (let i = 0; i < n; i++) {
    const lv = 1 + Math.floor((i / n) * 4);
    parts.push(`<rect x="${r2(x0 + i * (sq + 5))}" y="40" width="${sq}" height="${sq}" rx="3.5" fill="${t.squares[Math.min(4, lv)]}" class="${card.anim('pop', 0.3 + i * 0.05, { dur: 0.3 })}"/>`);
  }
  card.add(`<g>${parts.join('')}</g>`);
  return card;
}

export function projectCard({ project, index, t, langRows }) {
  const W = 630;
  const H = 230;
  const host = project.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const card = new Card({
    id: `project-${index + 1}`,
    width: W,
    height: H,
    t,
    period: 12,
    title: `${project.name}: ${project.description} Language: ${project.language}. Tags: ${project.tags.join(', ')}. Opens ${host}.`,
  });
  const colors = languageColors(langRows, t);
  const langColor = colors.get(project.language) ?? colors.get('Other') ?? t.squares[3];

  // Corner mark: 3x3 squares that draw an up-right arrow.
  const ax = W - 32 - 3 * 12;
  const ay = 26;
  const mark = [];
  ['###', '.##', '#.#'].forEach((row, r) =>
    [...row].forEach((px, c) => {
      mark.push(
        `<rect x="${ax + c * 12}" y="${ay + r * 12}" width="10" height="10" rx="2.5" fill="${px === '#' ? t.accent : t.squares[0]}" class="${card.anim('pop', 0.3 + (c + (2 - r)) * 0.07, { dur: 0.28 })}"/>`,
      );
    }),
  );
  card.add(mark.join(''));

  const nameSize = fitSize(project.name, W - 64 - 60, 28, 18);
  card.add(
    `<g class="${card.anim('fade', 0.45)}">`,
    card.text(project.name, { x: 32, y: 58, size: nameSize, weight: 700 }),
    card.text(host, { x: 32, y: 84, size: 15, fill: t.muted }),
    '</g>',
  );

  const descSize = 18;
  const lines = wrap(project.description, Math.floor((W - 64) / (descSize * CHAR_WIDTH))).slice(0, 2);
  lines.forEach((line, i) => card.add(card.text(line, { x: 32, y: 124 + i * 26, size: descSize, cls: card.anim('fade', 0.6 + i * 0.08) })));

  // Language square + tags.
  const by = H - 30;
  let x = 32;
  card.add(
    `<g class="${card.anim('fade', 0.85)}">`,
    `<rect x="${x}" y="${by - 14}" width="15" height="15" rx="3.5" fill="${langColor}"/>`,
    card.text(project.language, { x: x + 24, y: by, size: 16, fill: t.text }),
    '</g>',
  );
  x += 24 + project.language.length * CHAR_WIDTH * 16 + 22;
  project.tags.forEach((tag, i) => {
    const w = tag.length * CHAR_WIDTH * 14 + 20;
    if (x + w > W - 32) return;
    card.add(
      `<g class="${card.anim('pop', 1 + i * 0.12, { dur: 0.32 })}">`,
      `<rect x="${r2(x)}" y="${by - 19}" width="${r2(w)}" height="26" rx="6" fill="${t.squares[0]}" stroke="${t.border}"/>`,
      card.text(tag, { x: x + 10, y: by - 1, size: 14, fill: t.muted }),
      '</g>',
    );
    x += w + 8;
  });
  return card;
}

