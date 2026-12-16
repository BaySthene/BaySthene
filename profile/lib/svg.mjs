// A tiny SVG card builder.
// - Every element is drawn in its finished state; CSS keyframes only add the build-up.
// - One loop per card: build -> hold -> clear -> build again.
// - Fonts are embedded per card, subset to the glyphs the card actually uses.
import { embedFonts, CHAR_WIDTH } from './font.mjs';

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const r2 = (n) => Math.round(n * 100) / 100;
const pct = (n) => `${r2(Math.min(100, Math.max(0, n)))}%`;

// Keyframe bodies per animation type. `a` = from-state, `b` = overshoot, `z` = finished.
const TYPES = {
  pop: {
    a: 'opacity:0;transform:scale(.35)',
    b: 'opacity:1;transform:scale(1.14)',
    z: 'opacity:1;transform:none',
  },
  fade: {
    a: 'opacity:0;transform:translateY(6px)',
    b: 'opacity:1;transform:translateY(-1px)',
    z: 'opacity:1;transform:none',
  },
  drop: {
    a: 'opacity:0;transform:translateY(-70px)',
    b: 'opacity:1;transform:translateY(3px)',
    z: 'opacity:1;transform:none',
  },
  flip: {
    a: 'opacity:.4;transform:scaleX(0)',
    b: 'opacity:1;transform:scaleX(1.06)',
    z: 'opacity:1;transform:none',
  },
  growY: {
    a: 'transform:scaleY(0)',
    b: 'transform:scaleY(1)',
    z: 'transform:none',
  },
  growX: {
    a: 'transform:scaleX(0)',
    b: 'transform:scaleX(1)',
    z: 'transform:none',
  },
  show: {
    a: 'opacity:0',
    b: 'opacity:1',
    z: 'opacity:1',
  },
};

export class Card {
  /**
   * @param {object} o
   * @param {string} o.id      short id, used to prefix SVG ids
   * @param {number} o.width
   * @param {number} o.height
   * @param {object} o.t       theme tokens
   * @param {number} [o.period] loop length in seconds (10-14)
   * @param {string} o.title   accessible title
   */
  constructor({ id, width, height, t, period = 12, title }) {
    this.id = id;
    this.width = width;
    this.height = height;
    this.t = t;
    this.period = period;
    this.title = title;
    this.parts = [];
    this.defs = [];
    this.css = [];
    this.glyphs = { 400: new Set(), 700: new Set() };
    this.keyframes = new Map(); // key -> class name
    this.buildEnd = 0; // latest build-in time seen, drives the clear ripple
    this.pending = []; // [className, type, start, dur, order]
    this.symbols = new Map(); // "size|rx" -> id
  }

  /**
   * A rounded square drawn through a shared <rect> in <defs> (keeps big grids small).
   * Fill and class sit on the <use>, so it can be animated on its own.
   */
  square(x, y, size, rx, fill, cls) {
    const key = `${r2(size)}|${r2(rx)}`;
    let id = this.symbols.get(key);
    if (!id) {
      id = `q${this.symbols.size}`;
      this.symbols.set(key, id);
      this.def(`<rect id="${id}" width="${r2(size)}" height="${r2(size)}" rx="${r2(rx)}"/>`);
    }
    return `<use href="#${id}" x="${r2(x)}" y="${r2(y)}"${fill ? ` fill="${fill}"` : ''}${cls ? ` class="${cls}"` : ''}/>`;
  }

  /** Emits squares grouped by fill colour: [{x, y, size, rx, fill, cls}]. Order inside a grid does not matter. */
  squares(list) {
    const byFill = new Map();
    for (const q of list) {
      if (!byFill.has(q.fill)) byFill.set(q.fill, []);
      byFill.get(q.fill).push(this.square(q.x, q.y, q.size, q.rx, null, q.cls));
    }
    return [...byFill].map(([fill, uses]) => `<g fill="${fill}">${uses.join('')}</g>`).join('');
  }

  add(...s) {
    this.parts.push(...s);
    return this;
  }

  def(s) {
    this.defs.push(s);
  }

  style(s) {
    this.css.push(s);
  }

  /**
   * Returns a class list that animates an element in at `start` seconds.
   * `order` (0..1) decides where the element sits in the clear ripple; defaults to its start.
   */
  anim(type, start, { dur = 0.38, order, origin } = {}) {
    if (!TYPES[type]) throw new Error(`unknown animation ${type}`);
    const s = Math.round(start * 50) / 50; // 20 ms buckets keep the CSS small
    const key = `${type}|${s}|${dur}|${order ?? ''}`;
    let cls = this.keyframes.get(key);
    if (!cls) {
      cls = `k${this.keyframes.size.toString(36)}`;
      this.keyframes.set(key, cls);
      this.pending.push([cls, type, s, dur, order]);
    }
    this.buildEnd = Math.max(this.buildEnd, s + dur);
    const o = origin ? ` o${origin}` : '';
    return `a ${cls}${o}`;
  }

  /** Records glyphs and returns a <text> element. */
  text(str, { x, y, size = 20, weight = 400, fill, anchor, cls, attrs = '', spacing } = {}) {
    const s = String(str);
    for (const ch of s) this.glyphs[weight >= 600 ? 700 : 400].add(ch);
    const a = [
      `x="${r2(x)}"`,
      `y="${r2(y)}"`,
      `font-size="${size}"`,
      weight >= 600 ? 'font-weight="700"' : '',
      `fill="${fill ?? this.t.text}"`,
      anchor ? `text-anchor="${anchor}"` : '',
      spacing ? `letter-spacing="${spacing}"` : '',
      cls ? `class="${cls}"` : '',
      attrs,
    ]
      .filter(Boolean)
      .join(' ');
    return `<text ${a}>${esc(s)}</text>`;
  }

  /** Several coloured runs on one line, laid out with the monospace advance. */
  runs(list, { x, y, size = 20, cls, anchor } = {}) {
    const cw = CHAR_WIDTH * size;
    const total = list.reduce((n, r) => n + [...String(r.text)].length, 0);
    let cx = anchor === 'end' ? x - total * cw : x;
    const out = [];
    for (const r of list) {
      // Leading spaces become an x offset, so nothing depends on whitespace handling.
      const str = String(r.text);
      const lead = str.length - str.trimStart().length;
      const body = str.trim();
      if (body) out.push(this.text(body, { x: cx + lead * cw, y, size, weight: r.weight, fill: r.fill, spacing: r.spacing }));
      cx += [...str].length * cw;
    }
    return cls ? `<g class="${cls}">${out.join('')}</g>` : out.join('');
  }

  /** Small "Sample data" pill in the top-right corner. */
  sampleLabel(show) {
    if (!show) return;
    const label = 'Sample data';
    const size = 15;
    const w = label.length * CHAR_WIDTH * size + 22;
    const x = this.width - 24 - w;
    const y = 20;
    this.add(
      `<g class="sample"><rect x="${r2(x)}" y="${y}" width="${r2(w)}" height="26" rx="6" fill="none" stroke="${this.t.muted}" stroke-dasharray="3 3"/>`,
      this.text(label, { x: x + 11, y: y + 18, size, fill: this.t.muted }),
      '</g>',
    );
  }

  /** Builds the keyframes. Clear ripples in the same order as the build, near the end of the loop. */
  keyframeCss() {
    const P = this.period;
    const clearStart = P - 1.45;
    const clearSpread = 0.7;
    const clearDur = 0.3;
    const end = Math.max(0.01, this.buildEnd);
    const out = [];
    for (const [cls, type, s, dur, order] of this.pending) {
      const k = TYPES[type];
      const frac = order ?? Math.min(1, s / end);
      const c = clearStart + frac * clearSpread;
      const p = (t) => pct((t / P) * 100);
      const frames = [];
      if (s > 0) frames.push(`0%,${p(s)}{${k.a}}`);
      else frames.push(`0%{${k.a}}`);
      frames.push(`${p(s + dur * 0.62)}{${k.b}}`);
      frames.push(`${p(s + dur)},${p(c)}{${k.z}}`);
      frames.push(`${p(c + clearDur)},100%{${k.a}}`);
      out.push(`@keyframes ${cls}{${frames.join('')}}.${cls}{animation-name:${cls}}`);
    }
    return out.join('');
  }

  async render() {
    const t = this.t;
    const fonts = await embedFonts(this.glyphs);
    const css = [
      fonts,
      `text{font-family:"JBM",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre;font-variant-ligatures:none}`,
      `.a{animation-duration:${this.period}s;animation-iteration-count:infinite;animation-timing-function:cubic-bezier(.25,.7,.3,1);animation-fill-mode:both;transform-box:fill-box;transform-origin:center}`,
      `.oT{transform-origin:50% 0}.oB{transform-origin:50% 100%}.oL{transform-origin:0 50%}`,
      this.keyframeCss(),
      ...this.css,
      `@media (prefers-reduced-motion:reduce){.a,.a *{animation:none!important}.sweep{display:none}}`,
    ].join('');
    const titleId = `${this.id}-title`;
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${this.width}" height="${this.height}" viewBox="0 0 ${this.width} ${this.height}" role="img" aria-labelledby="${titleId}">`,
      `<title id="${titleId}">${esc(this.title)}</title>`,
      `<style>${css}</style>`,
      this.defs.length ? `<defs>${this.defs.join('')}</defs>` : '',
      `<rect x=".75" y=".75" width="${this.width - 1.5}" height="${this.height - 1.5}" rx="14" fill="${t.bg}" stroke="${t.border}" stroke-width="1.5"/>`,
      ...this.parts,
      `</svg>`,
    ].join('\n');
  }
}

/** Greedy word wrap for a monospace font. */
export function wrap(text, maxChars) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    if (!line) line = w;
    else if ((line + ' ' + w).length <= maxChars) line += ' ' + w;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Largest font size (<= max) that fits `text` into `width`, never below `min`. */
export function fitSize(text, width, max, min = 12) {
  const n = [...String(text)].length || 1;
  return Math.max(min, Math.min(max, Math.floor((width / (n * CHAR_WIDTH)) * 10) / 10));
}

/** Common card heading: an accent square, a bold title and a muted note. */
export function heading(card, title, note, { x = 32, y = 50, start = 0 } = {}) {
  const t = card.t;
  const size = 22;
  card.add(
    `<rect x="${x}" y="${y - 15}" width="16" height="16" rx="3.5" fill="${t.accentMid}" class="${card.anim('pop', start)}"/>`,
    `<g class="${card.anim('fade', start + 0.08)}">`,
    card.text(title, { x: x + 28, y, size, weight: 700 }),
    note ? card.text(note, { x: x + 28 + (title.length + 2) * CHAR_WIDTH * size, y, size: 17, fill: t.muted }) : '',
    '</g>',
  );
}

export { r2 };
