// Loads profile/data/github.json (written by fetch.mjs). Without it, builds
// clearly labelled sample data so the cards can still be drawn.
import { readFile } from 'node:fs/promises';

export async function loadData(file) {
  try {
    const raw = JSON.parse(await readFile(file, 'utf8'));
    return { ...raw, sample: false };
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    return sampleData();
  }
}

// Deterministic pseudo random numbers (mulberry32).
export function rng(seed) {
  let a = typeof seed === 'number' ? seed : [...String(seed)].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0), 7);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const iso = (d) => d.toISOString().slice(0, 10);

/** Sample data: round, obviously illustrative numbers. Every card that uses it says "Sample data". */
export function sampleData(today = new Date()) {
  const rand = rng('sample-calendar');
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 364 - start.getUTCDay()); // start on a Sunday, like GitHub
  const days = [];
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const r = rand();
    const count = r < 0.35 ? 0 : r < 0.65 ? 1 + Math.floor(rand() * 3) : r < 0.88 ? 3 + Math.floor(rand() * 5) : 8 + Math.floor(rand() * 10);
    days.push({ date: iso(d), count });
  }
  // A visible streak so the streak animation has something to show.
  for (let i = 0; i < 21; i++) days[days.length - 60 + i].count ||= 2;
  return {
    sample: true,
    login: 'sample',
    fetchedAt: null,
    calendar: { total: days.reduce((n, d) => n + d.count, 0), days: withLevels(days) },
    totals: { commits: 1000, pullRequests: 100, issues: 10, stars: 50, repos: 20, followers: 30 },
    languages: [
      { name: 'C#', size: 50 },
      { name: 'TypeScript', size: 30 },
      { name: 'Vue', size: 10 },
      { name: 'Swift', size: 5 },
      { name: 'Shell', size: 5 },
    ],
  };
}

/** GitHub-like quartile levels when the API did not provide them. */
function withLevels(days) {
  const counts = days.map((d) => d.count).filter((c) => c > 0).sort((a, b) => a - b);
  const q = (p) => counts[Math.floor(p * (counts.length - 1))] ?? 1;
  const [q1, q2, q3] = [q(0.25), q(0.5), q(0.75)];
  return days.map((d) => ({ ...d, level: d.count === 0 ? 0 : d.count <= q1 ? 1 : d.count <= q2 ? 2 : d.count <= q3 ? 3 : 4 }));
}

/** Current and longest streak (in days) with their date ranges. */
export function streaks(days) {
  let longest = { length: 0, start: null, end: null };
  let run = 0;
  let runStart = null;
  days.forEach((d, i) => {
    if (d.count > 0) {
      if (run === 0) runStart = i;
      run++;
      if (run > longest.length) longest = { length: run, start: runStart, end: i };
    } else run = 0;
  });
  // Current streak ends today, or yesterday if today has no contributions yet.
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  let current = { length: 0, start: null, end: null };
  if (i >= 0 && days[i].count > 0) {
    const end = i;
    while (i >= 0 && days[i].count > 0) i--;
    current = { length: end - i, start: i + 1, end };
  }
  return { current, longest };
}

/**
 * Splits 100 squares between languages (largest remainder), keeping at most
 * `top` named languages and folding the rest into "Other".
 */
export function languageSquares(languages, top = 4) {
  const total = languages.reduce((n, l) => n + l.size, 0);
  if (!total) return [];
  const sorted = [...languages].sort((a, b) => b.size - a.size);
  const named = sorted.slice(0, top);
  const rest = sorted.slice(top).reduce((n, l) => n + l.size, 0);
  const rows = named.map((l) => ({ name: l.name, size: l.size }));
  if (rest > 0) rows.push({ name: 'Other', size: rest, other: true });
  const exact = rows.map((r) => (r.size / total) * 100);
  const squares = exact.map(Math.floor);
  let left = 100 - squares.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    squares[i]++;
    left--;
  }
  return rows.map((r, i) => ({ ...r, squares: squares[i] })).filter((r) => r.squares > 0 || !r.other);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Mar 3, 2026" */
export function fmtDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/** "Mar 3 – Apr 12, 2026" or "Dec 30, 2025 – Jan 4, 2026" */
export function fmtRange(a, b) {
  if (!a || !b) return '';
  if (a === b) return fmtDate(a);
  const [ya, ma, da] = a.split('-').map(Number);
  const [yb, mb, db] = b.split('-').map(Number);
  if (ya === yb) return `${MONTHS[ma - 1]} ${da} – ${MONTHS[mb - 1]} ${db}, ${yb}`;
  return `${fmtDate(a)} – ${fmtDate(b)}`;
}

export const monthName = (m) => MONTHS[m];

export const fmtNum = (n) => Number(n).toLocaleString('en-US');
