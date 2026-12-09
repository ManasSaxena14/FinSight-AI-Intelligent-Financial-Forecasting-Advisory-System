#!/usr/bin/env node
/**
 * FinSight brand builder. The logo is drawn here, from numbers, and written out as:
 *   frontend/src/lib/brand.js        geometry the React <Logo> draws from
 *   frontend/public/favicon.svg      browser tab icon
 *   frontend/public/brand/*.svg      logo files for slides, print and other sites
 * The PNG icons and the share image in frontend/public are rendered from these SVGs.
 * Run it after changing anything below:  node scripts/brand/build.mjs
 *
 * The mark is a kolam: one strand woven round a rising chain of five dots, passing over and
 * under itself at every crossing. Four dots stay dark; the highest holds the light. It is the
 * product in one picture: the months already lived, woven together, and the point ahead.
 * The wordmark is monoline capitals with the same stroke logic, drawn on a 100 unit cap height.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bounds, traceKolam } from '../../frontend/src/lib/kolam.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const f = (v) => +v.toFixed(2);

export const COLORS = {
  champagne: '#e6c788', jade: '#5fcfa8', ground: '#0b0e14', tile: '#10151f', tileEdge: '#252d3d', white: '#f4f6fa',
  paper: '#f7f4ec', ink: '#16203a', jadeOnPaper: '#0c7a5a', champagneOnPaper: '#8a6a22',
};

// ── the mark ─────────────────────────────────────────────────────────────────
const DOTS = [[0, 2], [1, 2], [1, 1], [2, 1], [2, 0]].map(([x, y], i) => ({ x, y, i }));
const LIT = 4; // the highest dot
const UNIT = 100;
const PAD = 0.58;
const CROSS_RADIUS = 0.3;

/** Strand segments, crossings and which strand passes over, for one stroke weight. */
function knot({ stroke, gap }) {
  const b = bounds(DOTS);
  const ox = (PAD - b.minX) * UNIT;
  const oy = (PAD - b.minY) * UNIT;
  const X = (v) => f(v * UNIT + ox);
  const Y = (v) => f(v * UNIT + oy);
  const segs = traceKolam(DOTS).flatMap((s) => s.segments);
  const seg = (g) => `M${X(g[0])} ${Y(g[1])}C${X(g[2])} ${Y(g[3])} ${X(g[4])} ${Y(g[5])} ${X(g[6])} ${Y(g[7])}`;

  // A crossing is the midpoint of an edge shared by two tiles.
  const half = (v) => Math.abs(v * 2 - Math.round(v * 2)) < 1e-6 && Math.round(v * 2) % 2 !== 0;
  const found = new Map();
  for (const g of segs) {
    const ends = [[g[0], g[1], g[2] - g[0], g[3] - g[1]], [g[6], g[7], g[6] - g[4], g[7] - g[5]]];
    for (const [x, y, tx, ty] of ends) {
      if (half(x) === half(y)) continue;
      const key = `${f(x)},${f(y)}`;
      if (!found.has(key)) found.set(key, { x, y, items: [] });
      found.get(key).items.push({ g, slope: tx * ty > 0 ? 1 : -1 });
    }
  }
  const clips = [];
  const over = [];
  for (const { x, y, items } of found.values()) {
    const top = (Math.floor(x) + Math.floor(y)) % 2 === 0 ? 1 : -1; // alternate: over, under, over...
    clips.push({ cx: X(x), cy: Y(y), r: f(CROSS_RADIUS * UNIT) });
    over.push([...new Set(items.filter((it) => it.slope === top).map((it) => seg(it.g)))].join(''));
  }
  const lit = { x: X(DOTS[LIT].x), y: Y(DOTS[LIT].y) };
  return {
    w: f((b.maxX - b.minX + 2 * PAD) * UNIT), h: f((b.maxY - b.minY + 2 * PAD) * UNIT),
    stroke, gap, all: segs.map(seg).join(''), clips, over, lit, litR: f(stroke * 0.95),
  };
}

export const WEIGHTS = { display: knot({ stroke: 11, gap: 6 }), ui: knot({ stroke: 14, gap: 6 }), icon: knot({ stroke: 18, gap: 7 }) };

// ── the wordmark ─────────────────────────────────────────────────────────────
const S = 11;
const H = S / 2;
const LETTERS = {
  F: { w: 56, d: `M${H} 105V-5M${H} ${H}H56M${H} 50H46` },
  I: { w: S, d: `M${H} -5V105` },
  N: { w: 70, d: `M${H} -5V105M${70 - H} -5V105M2.55 -5L67.45 105` },
  S: { w: 56, d: 'M50.5 27C50.5 13 40 5.5 28 5.5C14 5.5 5.5 14 5.5 27C5.5 41 16 46 28 50C40 54 50.5 59 50.5 73C50.5 86 41 94.5 28 94.5C15 94.5 5.5 87 5.5 74' },
  G: { w: 68, d: 'M64 28C60 14 49 5.5 36 5.5C18 5.5 5.5 22 5.5 50C5.5 78 18 94.5 36 94.5C52 94.5 62.5 85 62.5 70V52H38' },
  H: { w: 70, d: `M${H} -5V105M${70 - H} -5V105M${H} 50H${70 - H}` },
  T: { w: 66, d: `M0 ${H}H66M33 ${H}V105` },
  A: { w: 56, d: 'M2 105L28 -5M54 105L28 -5M13 70H43' },
};
const TRACK = 27;
const AI_GAP = 50;
const AI_SCALE = 0.62;

function letters(text) {
  let x = 0;
  const out = [];
  for (const ch of text) {
    out.push({ x, d: LETTERS[ch].d });
    x += LETTERS[ch].w + TRACK;
  }
  return { items: out, width: x - TRACK };
}
const MAIN = letters('FINSIGHT');
const AI = letters('AI');
export const WORDMARK = { width: f(MAIN.width + AI_GAP + AI.width * AI_SCALE), main: MAIN.items, ai: AI.items, aiX: MAIN.width + AI_GAP, aiScale: AI_SCALE, stroke: S };

// ── the lockup: mark 100 tall, capitals 34 tall, centred on the mark ─────────
const CAP = 0.38;
const GAP = 24;
const markSide = 100; // the mark is square
export const LOCKUP = { w: f(markSide + GAP + WORDMARK.width * CAP), h: 100, wordX: markSide + GAP, wordY: f(50 - 50 * CAP), cap: CAP };

// ── static SVG output ────────────────────────────────────────────────────────
function markSvg(weight, id, { weave, lit }) {
  const k = WEIGHTS[weight];
  const holes = k.clips.map((c, i) => `<g clip-path="url(#${id}c${i})"><path d="${k.over[i]}" fill="none" stroke="#000" stroke-width="${k.stroke + 2 * k.gap}"/></g>`).join('');
  const tops = k.clips.map((c, i) => `<g clip-path="url(#${id}c${i})"><path d="${k.over[i]}" fill="none" stroke="${weave}" stroke-width="${k.stroke}"/></g>`).join('');
  return {
    defs: `<mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="${k.w}" height="${k.h}"><rect width="${k.w}" height="${k.h}" fill="#fff"/>${holes}</mask>${k.clips.map((c, i) => `<clipPath id="${id}c${i}"><circle cx="${c.cx}" cy="${c.cy}" r="${c.r}"/></clipPath>`).join('')}`,
    body: `<g mask="url(#${id}m)"><path d="${k.all}" fill="none" stroke="${weave}" stroke-width="${k.stroke}" stroke-linejoin="round"/></g>${tops}<circle cx="${k.lit.x}" cy="${k.lit.y}" r="${k.litR}" fill="${lit}"/>`,
    w: k.w, h: k.h,
  };
}

function lockupSvg({ id, weave, lit, word, ai }) {
  const m = markSvg('display', id, { weave, lit });
  const margin = 8; // breathing room in lockup units
  const unit = 4; // one lockup unit is four pixels in the file
  const box = `${-margin} ${-margin} ${f(LOCKUP.w + 2 * margin)} ${f(100 + 2 * margin)}`;
  const letters = (items, color) => `<g stroke="${color}">${items.map((l) => `<path transform="translate(${f(l.x)} 0)" d="${l.d}"/>`).join('')}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f((LOCKUP.w + 2 * margin) * unit)}" height="${(100 + 2 * margin) * unit}" viewBox="${box}" role="img" aria-label="FinSight AI">
  <title>FinSight AI</title>
  <defs>${m.defs}<clipPath id="${id}w"><rect x="-20" y="0" width="${f(WORDMARK.width + 40)}" height="100"/></clipPath></defs>
  <g transform="scale(${f(100 / m.h)})">${m.body}</g>
  <g transform="translate(${LOCKUP.wordX} ${LOCKUP.wordY}) scale(${LOCKUP.cap})" fill="none" stroke-width="${S}" clip-path="url(#${id}w)">${letters(WORDMARK.main, word)}<g transform="translate(${f(WORDMARK.aiX)} ${100 - 100 * AI_SCALE}) scale(${AI_SCALE})">${letters(WORDMARK.ai, ai)}</g></g>
</svg>
`;
}

function tileSvg({ size = 512, radius = 0.225, scaleOfTile = 0.64, background = COLORS.tile, edge = COLORS.tileEdge, weight = 'icon', id = 't' }) {
  const m = markSvg(weight, id, { weave: COLORS.champagne, lit: COLORS.jade });
  const k = (size * scaleOfTile) / m.h;
  const off = (size - m.w * k) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="FinSight AI">
  <rect width="${size}" height="${size}" rx="${f(size * radius)}" fill="${background}"/>${edge ? `\n  <rect x="0.5" y="0.5" width="${size - 1}" height="${size - 1}" rx="${f(size * radius - 0.5)}" fill="none" stroke="${edge}"/>` : ''}
  <defs>${m.defs}</defs>
  <g transform="translate(${f(off)} ${f(off)}) scale(${f(k)})">${m.body}</g>
</svg>
`;
}

function markOnlySvg(colors, id) {
  const m = markSvg('display', id, colors);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${m.w * 2}" height="${m.h * 2}" viewBox="0 0 ${m.w} ${m.h}" role="img" aria-label="FinSight AI">
  <title>FinSight AI</title>
  <defs>${m.defs}</defs>${m.body}
</svg>
`;
}

// ── write everything ─────────────────────────────────────────────────────────
const dark = { weave: COLORS.champagne, lit: COLORS.jade, word: COLORS.white, ai: COLORS.champagne };
const light = { weave: COLORS.ink, lit: COLORS.jadeOnPaper, word: COLORS.ink, ai: COLORS.champagneOnPaper };

const files = {
  'frontend/public/favicon.svg': tileSvg({ size: 64, radius: 0.22, scaleOfTile: 0.8, edge: null, background: COLORS.ground, id: 'fav' }),
  'frontend/public/brand/logo-on-dark.svg': lockupSvg({ id: 'ld', ...dark }),
  'frontend/public/brand/logo-on-light.svg': lockupSvg({ id: 'll', ...light }),
  'frontend/public/brand/mark-on-dark.svg': markOnlySvg({ weave: COLORS.champagne, lit: COLORS.jade }, 'md'),
  'frontend/public/brand/mark-on-light.svg': markOnlySvg({ weave: COLORS.ink, lit: COLORS.jadeOnPaper }, 'ml'),
  'frontend/public/brand/app-icon.svg': tileSvg({ size: 512, id: 'app' }),
  // Full-bleed squares for iOS and Android, which round the corners themselves.
  'frontend/public/brand/app-icon-square.svg': tileSvg({ size: 512, radius: 0, edge: null, scaleOfTile: 0.56, id: 'sq' }),
};

const js = `// Generated by scripts/brand/build.mjs. Do not edit by hand.
export const MARK = ${JSON.stringify({ display: strip(WEIGHTS.display), ui: strip(WEIGHTS.ui) })};
export const WORDMARK = ${JSON.stringify(WORDMARK)};
export const LOCKUP = ${JSON.stringify(LOCKUP)};
`;
function strip(k) {
  return { w: k.w, h: k.h, stroke: k.stroke, gap: k.gap, all: k.all, clips: k.clips, over: k.over, lit: k.lit, litR: k.litR };
}
files['frontend/src/lib/brand.js'] = js;

for (const [path, text] of Object.entries(files)) {
  const full = join(ROOT, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, text);
  console.log('wrote', path, `${(text.length / 1024).toFixed(1)} kB`);
}
