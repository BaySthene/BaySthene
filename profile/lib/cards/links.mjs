// 8. Links: one small button per link (each wrapped in a link in README.md).
import { Card, r2, fitSize } from '../svg.mjs';
import { icon } from '../icons.mjs';

export function linkButton({ link, index, t }) {
  const W = 400;
  const H = 112;
  const card = new Card({
    id: `link-${index + 1}`,
    width: W,
    height: H,
    t,
    period: 12,
    title: `${link.label}: ${link.handle} (${link.url.replace(/^https?:\/\//, '')})`,
  });
  // Logo on a square tile.
  const tile = 64;
  const tx = 24;
  const ty = (H - tile) / 2;
  card.add(
    `<g class="${card.anim('pop', 0.3 + index * 0.12, { dur: 0.4 })}">`,
    `<rect x="${tx}" y="${ty}" width="${tile}" height="${tile}" rx="12" fill="${t.squares[0]}" stroke="${t.border}"/>`,
    icon(link.icon, { x: tx + 16, y: ty + 16, size: 32, color: t.squares[4] }),
    '</g>',
  );
  const lx = tx + tile + 22;
  const room = W - lx - 64;
  card.add(
    `<g class="${card.anim('fade', 0.5 + index * 0.12)}">`,
    card.text(link.label, { x: lx, y: 50, size: fitSize(link.label, room, 24, 16), weight: 700 }),
    card.text(link.handle, { x: lx, y: 78, size: fitSize(link.handle, room, 17, 12), fill: t.muted }),
    '</g>',
  );
  // Tiny up-right arrow of squares.
  const ax = W - 24 - 3 * 9;
  const ay = (H - 3 * 9) / 2;
  const parts = [];
  ['###', '.##', '#.#'].forEach((row, r) =>
    [...row].forEach((px, c) => {
      if (px === '#') parts.push(`<rect x="${ax + c * 9}" y="${r2(ay + r * 9)}" width="7.5" height="7.5" rx="2" fill="${t.accent}" class="${card.anim('pop', 0.7 + index * 0.12 + (c + 2 - r) * 0.06, { dur: 0.26 })}"/>`);
    }),
  );
  card.add(parts.join(''));
  return card;
}
