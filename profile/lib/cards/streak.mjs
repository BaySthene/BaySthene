// 6. Streak: the year graph, then the longest streak lights up one day at a time.
import { Card, r2, heading } from '../svg.mjs';
import { streaks, fmtRange, fmtNum, monthName } from '../data.mjs';

export function streak({ data, t }) {
  const W = 1280;
  const H = 300;
  const days = data.calendar.days;
  const { current, longest } = streaks(days);
  const first = days[0]?.date;
  const last = days.at(-1)?.date;
  const range = (r) => (r.length ? fmtRange(days[r.start].date, days[r.end].date) : 'no streak yet');
  const card = new Card({
    id: 'streak',
    width: W,
    height: H,
    t,
    period: 14,
    title:
      `Contributions${data.sample ? ' (sample data)' : ''}: ${fmtNum(data.calendar.total)} in the last year (${fmtRange(first, last)}). ` +
      `Current streak ${current.length} days (${range(current)}). Longest streak ${longest.length} days (${range(longest)}).`,
  });
  heading(card, 'contributions', fmtRange(first, last), { x: 32 });
  card.sampleLabel(data.sample);

  // Weeks start on Sunday, like the GitHub graph.
  const firstDow = new Date(`${first}T00:00:00Z`).getUTCDay();
  const weeks = Math.ceil((days.length + firstDow) / 7);
  const gx = 40;
  const gy = 108;
  const cell = Math.min(15, 800 / weeks);
  const sq = cell * 0.8;
  const pos = (i) => {
    const k = i + firstDow;
    return { x: gx + Math.floor(k / 7) * cell, y: gy + (k % 7) * cell };
  };

  // Month labels where a month starts.
  let lastMonth = -1;
  days.forEach((d, i) => {
    const m = Number(d.date.slice(5, 7)) - 1;
    if (m !== lastMonth && Number(d.date.slice(8, 10)) <= 7) {
      const { x } = pos(i);
      if (x < gx + weeks * cell - 30) card.add(card.text(monthName(m), { x, y: gy - 12, size: 14, fill: t.muted, cls: card.anim('fade', 0.3) }));
    }
    lastMonth = m;
  });

  const graphDur = 1.6;
  const parts = [];
  days.forEach((d, i) => {
    const { x, y } = pos(i);
    const s = 0.35 + (Math.floor((i + firstDow) / 7) / weeks) * graphDur;
    parts.push({ x, y, size: sq, rx: sq * 0.2, fill: t.squares[d.level], cls: card.anim('pop', s, { dur: 0.28 }) });
  });
  card.add(card.squares(parts));

  // Longest streak: one day at a time, outlined in the text colour on the full accent.
  const sStart = 0.35 + graphDur + 0.4;
  const perDay = longest.length ? Math.min(0.09, 2.6 / longest.length) : 0;
  const lit = [];
  for (let i = longest.start ?? 0; longest.length && i <= longest.end; i++) {
    const { x, y } = pos(i);
    lit.push(
      `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(sq)}" height="${r2(sq)}" rx="${r2(sq * 0.2)}" fill="${t.accent}" stroke="${t.text}" stroke-width="1.4" class="${card.anim('pop', sStart + (i - longest.start) * perDay, { dur: 0.3 })}"/>`,
    );
  }
  card.add(`<g>${lit.join('')}</g>`);

  // Legend under the graph.
  const ly = gy + 7 * cell + 30;
  const legend = [0, 1, 2, 3, 4]
    .map((lv, i) => `<rect x="${r2(gx + 52 + i * (cell + 2))}" y="${r2(ly - sq + 2)}" width="${r2(sq)}" height="${r2(sq)}" rx="${r2(sq * 0.2)}" fill="${t.squares[lv]}"/>`)
    .join('');
  card.add(
    `<g class="${card.anim('fade', 0.5)}">`,
    card.text('less', { x: gx, y: ly, size: 14, fill: t.muted }),
    legend,
    card.text('more', { x: gx + 60 + 5 * (cell + 2), y: ly, size: 14, fill: t.muted }),
    `<rect x="${r2(gx + 120 + 5 * (cell + 2))}" y="${r2(ly - sq + 2)}" width="${r2(sq)}" height="${r2(sq)}" rx="${r2(sq * 0.2)}" fill="${t.accent}" stroke="${t.text}" stroke-width="1.4"/>`,
    card.text('longest streak', { x: gx + 128 + 6 * (cell + 2), y: ly, size: 14, fill: t.muted }),
    '</g>',
  );

  // Numbers beside the graph.
  const px = gx + weeks * cell + 40;
  const rowsInfo = [
    { value: fmtNum(data.calendar.total), label: 'contributions', note: 'last 12 months' },
    { value: `${current.length}`, label: current.length === 1 ? 'day current streak' : 'days current streak', note: range(current) },
    { value: `${longest.length}`, label: longest.length === 1 ? 'day longest streak' : 'days longest streak', note: range(longest) },
  ];
  const valueW = 100;
  rowsInfo.forEach((r, i) => {
    const y = 108 + i * 62;
    const s = sStart + 0.2 + i * 0.25;
    card.add(
      `<g class="${card.anim('fade', s)}">`,
      card.text(r.value, { x: px + valueW, y: y + 10, size: 32, weight: 700, anchor: 'end', fill: i === 2 ? t.accent : t.text }),
      card.text(r.label, { x: px + valueW + 18, y: y - 4, size: 16 }),
      card.text(r.note, { x: px + valueW + 18, y: y + 20, size: 14, fill: t.muted }),
      '</g>',
    );
  });
  return card;
}
