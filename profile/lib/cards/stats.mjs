// 4. Stats (half width): towers of stacked blocks on a log scale.
import { Card, r2, heading } from '../svg.mjs';
import { fmtNum } from '../data.mjs';

export function stats({ data, t }) {
  const W = 630;
  const H = 380;
  const items = [
    { label: 'commits', value: data.totals.commits },
    { label: 'PRs', value: data.totals.pullRequests },
    { label: 'issues', value: data.totals.issues },
    { label: 'stars', value: data.totals.stars },
    { label: 'repos', value: data.totals.repos },
  ];
  const card = new Card({
    id: 'stats',
    width: W,
    height: H,
    t,
    period: 12,
    title: `GitHub stats${data.sample ? ' (sample data)' : ''}: ${items.map((i) => `${fmtNum(i.value)} ${i.label}`).join(', ')}`,
  });
  heading(card, 'stats', 'all time · public', { x: 32 });
  card.sampleLabel(data.sample);

  const maxRows = 8;
  const max = Math.max(1, ...items.map((i) => i.value));
  // Log scale relative to the largest value; anything above zero gets at least one row.
  const rowsFor = (v) => (v <= 0 ? 0 : Math.max(1, Math.round((Math.log10(v + 1) / Math.log10(max + 1)) * maxRows)));

  const slot = (W - 64) / items.length;
  const sq = 22;
  const gap = 4;
  const perRow = 3;
  const towerW = perRow * sq + (perRow - 1) * gap;
  const base = 318;
  items.forEach((item, i) => {
    const cx = 32 + slot * i + slot / 2;
    const x0 = cx - towerW / 2;
    const rows = rowsFor(item.value);
    const s0 = 0.4 + i * 0.32;
    const parts = [];
    for (let r = 0; r < rows; r++) {
      // Lower rows lighter, top rows fuller.
      const lv = 1 + Math.min(3, Math.floor((r / Math.max(1, maxRows - 1)) * 4));
      const y = base - (r + 1) * (sq + gap) + gap;
      for (let c = 0; c < perRow; c++) {
        parts.push(`<rect x="${r2(x0 + c * (sq + gap))}" y="${r2(y)}" width="${sq}" height="${sq}" rx="4" fill="${t.squares[lv]}"/>`);
      }
      card.add(`<g class="${card.anim('drop', s0 + r * 0.09, { dur: 0.36 })}">${parts.splice(0).join('')}</g>`);
    }
    const topY = base - rows * (sq + gap) - 12;
    card.add(
      card.text(fmtNum(item.value), {
        x: cx,
        y: topY,
        size: 24,
        weight: 700,
        anchor: 'middle',
        cls: card.anim('pop', s0 + rows * 0.09 + 0.1),
      }),
      card.text(item.label, { x: cx, y: base + 32, size: 17, fill: t.muted, anchor: 'middle', cls: card.anim('fade', s0) }),
    );
  });
  card.add(`<rect x="32" y="${base + 6}" width="${W - 64}" height="2" rx="1" fill="${t.border}"/>`);
  return card;
}
