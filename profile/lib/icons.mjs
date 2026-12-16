// Logos from simple-icons (24x24 paths). When a logo is missing there, a simple
// line icon is drawn instead ("line:<name>" in config, or any unknown slug).
import * as si from 'simple-icons';

const bySlug = new Map(Object.values(si).filter((i) => i && i.slug).map((i) => [i.slug, i]));

// 24x24 line icons, stroked.
const LINE = {
  // Hexagon with a sharp sign: stands in for C#.
  csharp:
    '<path d="M12 2.5 20.5 7.25v9.5L12 21.5 3.5 16.75v-9.5Z"/><path d="M10.2 9v6M13.8 9v6M8.2 10.8h7.6M8.2 13.2h7.6"/>',
  // Globe: stands in for web frameworks.
  web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3Z"/>',
  // Database cylinder: stands in for ORMs and data tools.
  database:
    '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8v-13M4.5 12c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8"/>',
  // Envelope.
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6 8.5 7 8.5-7"/>',
  // Generic: two angle brackets.
  code: '<path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5"/>',
  // Arrow pointing up-right.
  external: '<path d="M8 16 16 8M9.5 8H16v6.5"/>',
};

/**
 * Returns SVG markup for an icon drawn in a 24x24 box, scaled to `size` at (x, y).
 * The returned group carries a transform, so animate a wrapper, not this element.
 */
export function icon(name, { x, y, size, color, strokeWidth = 1.8 }) {
  const s = size / 24;
  const tr = `translate(${round(x)} ${round(y)}) scale(${round(s, 4)})`;
  const slug = String(name ?? '');
  if (!slug.startsWith('line:') && bySlug.has(slug)) {
    return `<g transform="${tr}"><path d="${bySlug.get(slug).path}" fill="${color}"/></g>`;
  }
  const key = slug.replace(/^line:/, '');
  const body = LINE[key] ?? LINE.code;
  return `<g transform="${tr}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
}

export function hasLogo(name) {
  return bySlug.has(String(name ?? ''));
}

const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
