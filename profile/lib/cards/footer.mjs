// 9. Footer: `git push origin main`, a bar of squares filling up, then "Everything up-to-date".
import { Card, r2 } from '../svg.mjs';
import { CHAR_WIDTH } from '../font.mjs';

export function footer({ t }) {
  const W = 1280;
  const H = 180;
  const card = new Card({ id: 'footer', width: W, height: H, t, period: 12, title: 'git push origin main — Everything up-to-date' });
  const size = 22;
  const cw = CHAR_WIDTH * size;
  const x0 = 40;

  // Prompt, then the command typed one character at a time.
  card.add(card.text('$', { x: x0, y: 62, size, weight: 700, fill: t.accentMid, cls: card.anim('show', 0.2, { dur: 0.05 }) }));
  const cmd = 'git push origin main';
  [...cmd].forEach((ch, i) => {
    if (ch === ' ') return;
    card.add(card.text(ch, { x: x0 + (i + 2) * cw, y: 62, size, cls: card.anim('show', 0.45 + i * 0.06, { dur: 0.04 }) }));
  });
  const typed = 0.45 + cmd.length * 0.06;

  // Progress bar: squares filling left to right.
  const n = 48;
  const gap = 5;
  const label = '100%';
  const labelW = label.length * CHAR_WIDTH * 18;
  const barW = W - 2 * x0 - labelW - 28;
  const sq = (barW - (n - 1) * gap) / n;
  const by = 92;
  const parts = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + i * (sq + gap);
    parts.push(`<rect x="${r2(x)}" y="${by}" width="${r2(sq)}" height="${r2(sq)}" rx="${r2(sq * 0.22)}" fill="${t.squares[0]}"/>`);
    const lv = 1 + Math.min(3, Math.floor((i / n) * 4));
    parts.push(
      `<rect x="${r2(x)}" y="${by}" width="${r2(sq)}" height="${r2(sq)}" rx="${r2(sq * 0.22)}" fill="${t.squares[lv]}" class="${card.anim('pop', typed + 0.3 + i * 0.035, { dur: 0.22 })}"/>`,
    );
  }
  card.add(`<g>${parts.join('')}</g>`);
  const barDone = typed + 0.3 + n * 0.035;
  card.add(card.text(label, { x: W - x0, y: by + sq - 3, size: 18, fill: t.muted, anchor: 'end', cls: card.anim('fade', barDone) }));

  card.add(
    `<g class="${card.anim('fade', barDone + 0.35)}">`,
    `<rect x="${x0}" y="${150 - 15}" width="16" height="16" rx="3.5" fill="${t.accent}"/>`,
    card.text('Everything up-to-date', { x: x0 + 28, y: 150, size, weight: 700 }),
    '</g>',
  );
  return card;
}
