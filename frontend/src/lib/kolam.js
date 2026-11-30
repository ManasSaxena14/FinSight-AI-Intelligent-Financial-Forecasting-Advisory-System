/**
 * Kolam geometry. A kolam is a South Indian threshold drawing: a grid of dots
 * (pulli) with one line woven around every dot. Here a dot is a day.
 *
 * Each dot sits at the centre of a unit tile. Where two tiles touch, strands
 * cross at the shared edge; where a tile has no neighbour, the strand bends
 * back around its own dot. Tracing that rule gives the closed loop(s).
 */

const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // E, S, W, N (y grows down)
const KAPPA = 0.5523;

const key = (x, y) => `${x},${y}`;

/** Dots for a `cols` x `rows` block, optionally only the first `count`. */
export function gridDots(cols, rows, count = cols * rows, offset = 0) {
  const dots = [];
  for (let i = 0; i < count; i += 1) {
    const n = i + offset;
    dots.push({ x: n % cols, y: Math.floor(n / cols), i });
  }
  return dots.filter((d) => d.y < rows);
}

/**
 * Trace every strand. Returns [{ segments: [[x0,y0,c1x,c1y,c2x,c2y,x1,y1], ...] }]
 * in dot units, longest strand first.
 */
export function traceKolam(dots, { bulge = 0.44 } = {}) {
  const has = new Set(dots.map((d) => key(d.x, d.y)));
  const open = (x, y, s) => has.has(key(x + SIDES[s][0], y + SIDES[s][1]));

  // Where the strand touches side `s` of tile (x, y), and its direction there
  // when travelling clockwise (turn = 1) or anticlockwise (turn = -1).
  const anchor = (x, y, s, turn) => {
    const [nx, ny] = SIDES[s];
    const isOpen = open(x, y, s);
    const r = isOpen ? 0.5 : bulge;
    const tx = -ny * turn;
    const ty = nx * turn;
    return { px: x + nx * r, py: y + ny * r, nx, ny, tx, ty, isOpen };
  };

  const used = new Set();
  const strands = [];
  for (const d of dots) {
    for (let s0 = 0; s0 < 4; s0 += 1) {
      for (const t0 of [1, -1]) {
        // One directed arc per (tile, side, turn); its reverse is the same ink.
        const id = (x, y, s, t) => {
          const e = (s + (t === 1 ? 1 : 3)) % 4;
          return t === 1 ? `${x},${y},${s}` : `${x},${y},${e}`;
        };
        if (used.has(id(d.x, d.y, s0, t0))) continue;
        let { x, y } = d;
        let s = s0;
        let turn = t0;
        const segments = [];
        for (let guard = 0; guard < dots.length * 8; guard += 1) {
          const e = (s + (turn === 1 ? 1 : 3)) % 4;
          const arc = id(x, y, s, turn);
          if (used.has(arc)) break;
          used.add(arc);
          const a = anchor(x, y, s, turn);
          const b = anchor(x, y, e, turn);
          // On an open side the strand crosses at 45 degrees, otherwise it runs along the side.
          const dir = (p, out) => {
            if (!p.isOpen) return [p.tx, p.ty];
            const k = out ? 1 : -1;
            const vx = p.tx + p.nx * k;
            const vy = p.ty + p.ny * k;
            const len = Math.hypot(vx, vy);
            return [vx / len, vy / len];
          };
          const da = dir(a, false);
          const db = dir(b, true);
          const reach = 0.5 * KAPPA;
          const la = a.isOpen ? reach * 0.72 : reach * 0.94;
          const lb = b.isOpen ? reach * 0.72 : reach * 0.94;
          segments.push([a.px, a.py, a.px + da[0] * la, a.py + da[1] * la, b.px - db[0] * lb, b.py - db[1] * lb, b.px, b.py]);
          if (b.isOpen) {
            x += SIDES[e][0];
            y += SIDES[e][1];
            s = (e + 2) % 4;
            turn = -turn;
          } else {
            s = e;
          }
        }
        if (segments.length) strands.push({ segments });
      }
    }
  }
  return strands.sort((p, q) => q.segments.length - p.segments.length);
}

/** SVG path data for one strand, scaled to `unit` pixels per dot. */
export function strandPath({ segments }, unit, ox = 0, oy = 0) {
  const f = (v, o) => +(v * unit + o).toFixed(2);
  const first = segments[0];
  let d = `M${f(first[0], ox)} ${f(first[1], oy)}`;
  for (const g of segments) {
    d += `C${f(g[2], ox)} ${f(g[3], oy)} ${f(g[4], ox)} ${f(g[5], oy)} ${f(g[6], ox)} ${f(g[7], oy)}`;
  }
  return `${d}Z`;
}

/** Evenly spaced points along a strand, in dot units. */
export function sampleStrand({ segments }, count) {
  const fine = [];
  const steps = 24;
  segments.forEach((g) => {
    for (let k = 0; k < steps; k += 1) {
      const t = k / steps;
      const u = 1 - t;
      fine.push([
        u * u * u * g[0] + 3 * u * u * t * g[2] + 3 * u * t * t * g[4] + t * t * t * g[6],
        u * u * u * g[1] + 3 * u * u * t * g[3] + 3 * u * t * t * g[5] + t * t * t * g[7],
      ]);
    }
  });
  fine.push(fine[0]);
  const dist = [0];
  for (let i = 1; i < fine.length; i += 1) {
    dist.push(dist[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  }
  const total = dist[dist.length - 1];
  const out = [];
  let j = 1;
  for (let i = 0; i < count; i += 1) {
    const want = (i / (count - 1)) * total;
    while (j < dist.length - 1 && dist[j] < want) j += 1;
    const span = dist[j] - dist[j - 1] || 1;
    const t = (want - dist[j - 1]) / span;
    out.push([fine[j - 1][0] + (fine[j][0] - fine[j - 1][0]) * t, fine[j - 1][1] + (fine[j][1] - fine[j - 1][1]) * t]);
  }
  return out;
}

export function bounds(dots) {
  const xs = dots.map((d) => d.x);
  const ys = dots.map((d) => d.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}
