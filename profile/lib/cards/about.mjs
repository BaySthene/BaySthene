// 2. About: a `git log --graph` panel, newest first.
import { createHash } from 'node:crypto';
import { Card, r2, fitSize } from '../svg.mjs';
import { CHAR_WIDTH } from '../font.mjs';

const shortHash = (text) => createHash('sha1').update(text).digest('hex').slice(0, 7);

export function about({ config, t }) {
  const W = 1280;
  const items = config.about;
  const lineGap = 48;
  const top = 160;
  const H = top + (items.length - 1) * lineGap + 52;
  const card = new Card({
    id: 'about',
    width: W,
    height: H,
    t,
    period: 12,
    title: `About ${config.name}: ${items.map((i) => `${i.message} (${i.date})`).join('; ')}`,
  });

  // Window bar made of squares.
  const bar = [t.squares[4], t.squares[3], t.squares[2]]
    .map((c, i) => `<rect x="${28 + i * 22}" y="22" width="13" height="13" rx="3" fill="${c}" class="${card.anim('pop', i * 0.08)}"/>`)
    .join('');
  card.add(
    bar,
    card.text(`~/${config.username} — git log --graph`, { x: W / 2, y: 34, size: 17, fill: t.muted, anchor: 'middle', cls: card.anim('fade', 0.15) }),
    `<rect x="1.5" y="56" width="${W - 3}" height="1.5" fill="${t.border}"/>`,
  );
  card.add(
    card.runs(
      [
        { text: '$ ', fill: t.accentMid, weight: 700 },
        { text: 'git log --graph --pretty="%h%d %s %ar"', fill: t.text },
      ],
      { x: 32, y: 104, size: 21, cls: card.anim('fade', 0.3) },
    ),
  );

  // Branch line that draws downwards as commits appear.
  const nodeX = 44;
  const first = 0.7;
  const step = 0.42;
  const lastY = top + (items.length - 1) * lineGap;
  card.add(
    `<rect x="${nodeX + 5}" y="${top - 6}" width="3" height="${lastY - top + 12}" rx="1.5" fill="${t.squares[2]}" class="${card.anim('growY', first, { dur: step * (items.length - 1) + 0.3, origin: 'T' })}"/>`,
  );

  const dateSize = 19;
  const dateCol = W - 32;
  items.forEach((item, i) => {
    const y = top + i * lineGap;
    const s = first + i * step;
    const hash = shortHash(item.message);
    card.add(
      `<rect x="${nodeX - 2}" y="${y - 13}" width="17" height="17" rx="4" fill="${i === 0 ? t.accent : t.squares[3]}" class="${card.anim('pop', s)}"/>`,
    );
    const size = 21;
    const runs = [
      { text: hash, fill: t.accentMid },
      { text: ' ', fill: t.text },
    ];
    if (i === 0) {
      runs.push({ text: '(', fill: t.muted }, { text: 'HEAD -> main', fill: t.accent, weight: 700 }, { text: ') ', fill: t.muted });
    }
    const prefix = runs.reduce((n, r) => n + r.text.length, 0);
    const dateW = item.date.length * CHAR_WIDTH * dateSize;
    const room = dateCol - dateW - 24 - (nodeX + 32) - prefix * CHAR_WIDTH * size;
    const msgSize = Math.min(size, fitSize(item.message, room, size, 15));
    card.add(
      `<g class="${card.anim('fade', s + 0.1)}">`,
      card.runs(runs, { x: nodeX + 32, y, size }),
      card.text(item.message, { x: nodeX + 32 + prefix * CHAR_WIDTH * size, y, size: msgSize }),
      card.text(item.date, { x: dateCol, y, size: dateSize, fill: t.muted, anchor: 'end' }),
      '</g>',
    );
  });
  return card;
}
