// 1. Header: pixel face on the left, the name in a 5x7 pixel font on the right.
import { Card, r2, wrap } from '../svg.mjs';
import { CHAR_WIDTH } from '../font.mjs';
import { layoutWord } from '../pixelfont.mjs';
import { rng } from '../data.mjs';

export function header({ config, t, avatar }) {
  const W = 1280;
  const H = 420;
  const card = new Card({
    id: 'header',
    width: W,
    height: H,
    t,
    period: 13,
    title: `${config.name} — ${config.role}. ${config.location}.`,
  });

  // --- Face: N x N rounded squares, ripple from the top-left corner.
  const N = avatar.N;
  const cell = 360 / N;
  const sq = 7.5;
  const ax = 36;
  const ay = (H - N * cell) / 2;
  const faceParts = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const lv = avatar.levels[y * N + x];
      const fill = lv < 0 ? t.squares[0] : t.avatar[lv];
      const start = ((x + y) / (2 * N - 2)) * 1.5;
      faceParts.push({ x: ax + x * cell, y: ay + y * cell, size: sq * (cell / 9), rx: 1.7 * (cell / 9), fill, cls: card.anim('pop', start, { dur: 0.34 }) });
    }
  }
  card.add(card.squares(faceParts));

  // --- Right column.
  const rx = 440;
  const rw = W - rx - 40;
  card.add(
    card.runs(
      [
        { text: '$ ', fill: t.accentMid, weight: 700 },
        { text: 'whoami', fill: t.muted },
        { text: `  # @${config.username}`, fill: t.muted },
      ],
      { x: rx, y: 80, size: 20, cls: card.anim('fade', 0.5) },
    ),
  );

  // Name grid: a random contribution graph with the name drawn in it.
  const word = layoutWord(config.name);
  const cols = word.cols + 2;
  const rows = word.rows + 2;
  const g = Math.min(rw / cols, 18);
  const gs = g * 0.82;
  const gx = rx;
  const gy = 102;
  const rand = rng(`header-${config.username}`);
  const gridParts = [];
  const letterParts = [];
  const clipRects = [];
  const letterStart = 2.1;
  const letterSpan = 1.3;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const x = gx + c * g;
      const y = gy + r * g;
      const v = rand();
      // Background graph stays calm (levels 0-1) so the lit name reads clearly.
      const lv = v < 0.6 ? 0 : 1;
      const start = 0.7 + (c / cols) * 1.1 + (r % 2) * 0.04;
      gridParts.push({ x, y, size: gs, rx: gs * 0.2, fill: t.squares[lv], cls: card.anim('pop', start, { dur: 0.3 }) });
      if (word.on.has(`${c - 1},${r - 1}`)) {
        const ls = letterStart + ((c - 1) / word.cols) * letterSpan;
        const rect = `x="${r2(x)}" y="${r2(y)}" width="${r2(gs)}" height="${r2(gs)}" rx="${r2(gs * 0.2)}"`;
        letterParts.push({ x, y, size: gs, rx: gs * 0.2, fill: t.accent, cls: card.anim('pop', ls, { dur: 0.32 }) });
        clipRects.push(`<rect ${rect}/>`);
      }
    }
  }
  card.add(card.squares(gridParts), card.squares(letterParts));

  // Soft light sweeping across the lit squares once per loop.
  const clipId = `${card.id}-name`;
  const gradId = `${card.id}-sweep`;
  card.def(`<clipPath id="${clipId}">${clipRects.join('')}</clipPath>`);
  card.def(
    `<linearGradient id="${gradId}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity="${t.mode === 'dark' ? 0.5 : 0.55}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
  );
  const gridW = cols * g;
  const sweepW = 180;
  const P = card.period;
  const s0 = letterStart + letterSpan + 0.35;
  const s1 = s0 + 1.5;
  const p = (s) => `${r2((s / P) * 100)}%`;
  card.style(
    `.sweep{opacity:0;animation:${card.id}sw ${P}s linear infinite}` +
      `@keyframes ${card.id}sw{0%,${p(s0 - 0.01)}{opacity:0;transform:translateX(0)}${p(s0)}{opacity:1;transform:translateX(0)}${p(s1)}{opacity:1;transform:translateX(${r2(gridW + sweepW)}px)}${p(s1 + 0.01)},100%{opacity:0;transform:translateX(${r2(gridW + sweepW)}px)}}`,
  );
  card.add(
    `<g clip-path="url(#${clipId})"><rect class="sweep" x="${r2(gx - sweepW)}" y="${gy}" width="${sweepW}" height="${r2(rows * g)}" fill="url(#${gradId})"/></g>`,
  );

  // Role and location underneath.
  const [roleMain, ...roleRest] = String(config.role).split(' · ');
  let y = gy + rows * g + 48;
  const mainSize = Math.min(30, rw / (roleMain.length * CHAR_WIDTH));
  card.add(card.text(roleMain, { x: rx, y, size: r2(mainSize), weight: 700, cls: card.anim('fade', 3.2) }));
  y += 36;
  const restSize = 20;
  const restLines = wrap(roleRest.join(' · '), Math.floor(rw / (restSize * CHAR_WIDTH)));
  for (const line of restLines.slice(0, 2)) {
    card.add(card.text(line, { x: rx, y, size: restSize, fill: t.muted, cls: card.anim('fade', 3.35) }));
    y += 28;
  }
  // Location with a tiny pixel pin.
  const pin = ['.###.', '#####', '##.##', '#####', '.###.', '..#..'];
  const pinParts = [];
  pin.forEach((row, r) =>
    [...row].forEach((px, c) => {
      if (px === '#') pinParts.push(`<rect x="${r2(rx + c * 4)}" y="${r2(y - 20 + r * 4)}" width="3.4" height="3.4" fill="${t.accentMid}"/>`);
    }),
  );
  card.add(
    `<g class="${card.anim('fade', 3.5)}">${pinParts.join('')}`,
    card.text(config.location, { x: rx + 26, y, size: restSize, fill: t.text }),
    '</g>',
  );
  return card;
}
