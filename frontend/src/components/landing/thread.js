import { gridDots, sampleStrand, traceKolam } from '../../lib/kolam';

// Illustrative figures for the public page. Labelled as sample data on screen.
export const DAYS = [
  [0], [21000, 'Rent'], [420, 'Swiggy'], [180, 'Metro'], [649, 'Netflix'], [310, 'Chai Point'], [1240, 'BigBasket'], [260, 'Uber'], [999, 'Airtel'], [540, 'Zomato'],
  [0], [890, 'Uber'], [1650, 'BESCOM'], [230, 'Chai Point'], [2890, 'Myntra'], [480, 'Swiggy'], [0], [1120, 'BigBasket'], [350, 'Metro'], [760, 'BookMyShow'],
  [430, 'Zomato'], [0], [3400, 'Croma'], [280, 'Uber'], [610, 'Swiggy'], [1310, 'IRCTC'], [190, 'Chai Point'], [940, 'BigBasket'], [520, 'Zomato'], [370, 'Uber'],
];
export const PAST = [['Mar', 49800], ['Apr', 52400], ['May', 50100], ['Jun', 56900], ['Jul', 53200], ['Aug', 51700], ['Sep', 58400], ['Oct', 54100], ['Nov', 52900]];
export const AHEAD = [['Dec', 53360, 48900, 57800], ['Jan', 53900, 47600, 60200], ['Feb', 54200, 46500, 61900]];

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const span = (p, a, b) => clamp((p - a) / (b - a));
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Catmull-Rom through the points, sampled evenly in x. */
export function curveAt(pts, t) {
  const f = t * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(f));
  const u = f - i;
  const p0 = pts[Math.max(0, i - 1)];
  const p1 = pts[i];
  const p2 = pts[i + 1];
  const p3 = pts[Math.min(pts.length - 1, i + 2)];
  const y = 0.5 * (2 * p1[1] + (p2[1] - p0[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u * u + (3 * p1[1] - p0[1] - 3 * p2[1] + p3[1]) * u * u * u);
  return [p1[0] + (p2[0] - p1[0]) * u, y];
}

/** Everything both renderings of the month need, in box pixels. */
export function threadGeometry(w, h, samples) {
  const wide = w >= 820;
  const [cols, rows] = wide ? [10, 3] : [6, 5];
  const unit = Math.min((w - 4) / (cols - 0.1), (h - 4) / (rows - 0.1));
  const ox = (w - (cols - 1) * unit) / 2;
  const oy = h - unit * 0.46 - (rows - 1) * unit;
  const dots = gridDots(cols, rows);
  const strand = sampleStrand(traceKolam(dots)[0], samples).map(([x, y]) => [x * unit + ox, y * unit + oy]);

  const left = 6;
  const right = w - 6;
  const top = wide ? h * -0.12 : 54;
  const bottom = h - 40;
  const months = PAST.length + AHEAD.length;
  const X = (i) => left + 14 + ((right - left - 60) * i) / (months - 1);
  const Y = (v) => bottom - ((v - 44000) / (64000 - 44000)) * (bottom - top);
  const past = PAST.map(([m, v], i) => [X(i), Y(v), m, v]);
  const ahead = AHEAD.map(([m, v, lo, hi], i) => ({ x: X(PAST.length + i), y: Y(v), lo: Y(lo), hi: Y(hi), m, v, low: lo, high: hi }));
  const target = Array.from({ length: samples }, (_, i) => curveAt(past, i / (samples - 1)));
  return { w, h, unit, ox, oy, wide, dots: dots.map((d) => ({ ...d, px: d.x * unit + ox, py: d.y * unit + oy })), strand, past, ahead, target, bottom };
}
