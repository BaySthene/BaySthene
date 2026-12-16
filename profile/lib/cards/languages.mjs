// 5. Languages (half width): a 10x10 grid, one square per percent, with a legend.
import { Card, heading, fitSize } from '../svg.mjs';

/** Colour per language row: strongest square for the biggest language, muted for "Other". */
export function languageColors(rows, t) {
  const ramp = [t.squares[4], t.squares[3], t.squares[2], t.squares[1]];
  const map = new Map();
  let i = 0;
  for (const r of rows) map.set(r.name, r.other ? t.muted : ramp[Math.min(i++, ramp.length - 1)]);
  return map;
}

export function languages({ data, t, langRows }) {
  const W = 630;
  const H = 380;
  const card = new Card({
    id: 'languages',
    width: W,
    height: H,
    t,
    period: 12,
    title: `Languages${data.sample ? ' (sample data)' : ''}: ${langRows.map((r) => `${r.name} ${r.squares}%`).join(', ')}`,
  });
  heading(card, 'languages', 'by bytes · own repos', { x: 32 });
  card.sampleLabel(data.sample);

  const colors = languageColors(langRows, t);
  const cell = 24;
  const sq = 20.5;
  const gx = 32;
  const gy = 88;
  // Square-by-square fill, row by row, language after language.
  const fills = [];
  for (const r of langRows) for (let i = 0; i < r.squares; i++) fills.push(colors.get(r.name));
  while (fills.length < 100) fills.push(null);
  const parts = [];
  fills.forEach((fill, k) => {
    const x = gx + (k % 10) * cell;
    const y = gy + Math.floor(k / 10) * cell;
    // Empty slot underneath, filled square on top.
    parts.push({ x, y, size: sq, rx: 4, fill: t.squares[0] });
    if (fill) parts.push({ x, y, size: sq, rx: 4, fill, cls: card.anim('pop', 0.4 + k * 0.022, { dur: 0.3 }) });
  });
  // Empty slots first so the filled squares are drawn on top.
  card.add(card.squares(parts.filter((q) => !q.cls)), card.squares(parts.filter((q) => q.cls)));

  // Legend.
  const lx = gx + 10 * cell + 34;
  const lw = W - 32 - lx;
  langRows.forEach((r, i) => {
    const y = gy + 18 + i * 40;
    const s = 0.5 + i * 0.18;
    const pctText = `${r.squares}%`;
    const nameSize = fitSize(r.name, lw - 28 - 64, 19, 13);
    card.add(
      `<g class="${card.anim('fade', s)}">`,
      `<rect x="${lx}" y="${y - 15}" width="18" height="18" rx="4" fill="${colors.get(r.name)}"/>`,
      card.text(r.name, { x: lx + 30, y, size: nameSize }),
      card.text(pctText, { x: W - 32, y, size: 19, weight: 700, anchor: 'end' }),
      '</g>',
    );
  });
  if (!langRows.length) card.add(card.text('no language data', { x: lx, y: gy + 18, size: 18, fill: t.muted }));
  return card;
}
