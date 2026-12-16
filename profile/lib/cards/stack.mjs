// 3. Stack: square tiles, 8 per row, flipping in one by one.
import { Card, r2, heading, fitSize } from '../svg.mjs';
import { icon } from '../icons.mjs';

export function stack({ config, t }) {
  const W = 1280;
  const perRow = 8;
  const pad = 40;
  const gap = 16;
  const tile = (W - 2 * pad - (perRow - 1) * gap) / perRow;
  const rows = Math.ceil(config.stack.length / perRow);
  const top = 84;
  const H = top + rows * tile + (rows - 1) * gap + 36;
  const card = new Card({
    id: 'stack',
    width: W,
    height: H,
    t,
    period: 12,
    title: `Stack: ${config.stack.map((s) => s.name).join(', ')}`,
  });
  heading(card, 'stack', `${config.stack.length} tools`, { x: pad });

  config.stack.forEach((item, i) => {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    const x = pad + col * (tile + gap);
    const y = top + row * (tile + gap);
    const s = 0.35 + i * 0.11;
    const logo = 50;
    const nameSize = fitSize(item.name, tile - 20, 17, 12);
    card.add(
      `<g class="${card.anim('flip', s, { dur: 0.45 })}">`,
      `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(tile)}" height="${r2(tile)}" rx="12" fill="${t.squares[0]}" stroke="${t.border}"/>`,
      icon(item.icon, { x: x + (tile - logo) / 2, y: y + 24, size: logo, color: t.squares[4] }),
      card.text(item.name, { x: x + tile / 2, y: y + tile - 22, size: nameSize, anchor: 'middle', fill: t.text }),
      '</g>',
    );
  });
  return card;
}
