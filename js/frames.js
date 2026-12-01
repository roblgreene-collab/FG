// Plague Rat: ornate frames for the HUD bars, menu panels and the small boxes inside them (V33).
// In the original frame colours (dark wood-brown edge, tan rivets, a thin purple inner line), with
// carved detail: beading along the edges and a different ornament in the corners of each kind of box.
// Each frame is drawn pixel by pixel into a small canvas at start-up and used as a CSS border image
// (9-slice), so it fits any box size. Corners are drawn once (top left) and mirrored.
'use strict';

const FRAME_PAL = { k: '#000000', d: '#0b0806', E: '#4a3c2c', M: '#6e5a40', L: '#a08a64', H: '#c9b48a', P: '#8a5ab0', p: '#4a2f5e' };

// size: canvas size; band: colour keys from the outside in ('bead' = edge colour with small raised beads);
// q: corner size; corner(x, y): colour key for the ornament (null = leave the band / transparent).
// Every ornament gets a black outline automatically, so the shapes read against the band and the panel.
function frameURL(size, band, q, corner) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), put = (x, y, k) => { g.fillStyle = FRAME_PAL[k]; g.fillRect(x, y, 1, 1); };
  const bandAt = (along, d) => band[d] === 'bead' ? (along % 4 === 1 ? 'L' : along % 4 === 2 ? 'M' : 'E') : band[d];
  for (let i = 0; i < size; i++) for (let d = 0; d < band.length; d++) {
    const k = bandAt(i, d); put(i, d, k); put(i, size - 1 - d, k); put(d, i, k); put(size - 1 - d, i, k);
  }
  const shape = []; // the ornament for one corner, plus its outline
  for (let y = 0; y < q; y++) { shape.push([]); for (let x = 0; x < q; x++) shape[y].push(corner(x, y)); }
  const filled = (x, y) => x >= 0 && y >= 0 && x < q && y < q && shape[y][x] && shape[y][x] !== '-';
  for (let y = 0; y < q; y++) for (let x = 0; x < q; x++) {
    let k = shape[y][x];
    if (k === '-') k = null; // '-' = cut away (transparent)
    else if (!k && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) && x >= band.length - 1 && y >= band.length - 1) k = 'k';
    for (const [X, Y] of [[x, y], [size - 1 - x, y], [x, size - 1 - y], [size - 1 - x, size - 1 - y]]) {
      if (shape[y][x] === '-') g.clearRect(X, Y, 1, 1); else if (k) put(X, Y, k);
    }
  }
  return `url(${c.toDataURL()})`;
}
const BIG_BAND = ['k', 'E', 'bead', 'd', 'p'];
const ring = (x, y, cx, cy, r0, r1) => { const r = Math.hypot(x - cx, y - cy); return r >= r0 && r < r1; };
const lit = (x, y, cx, cy) => (x - cx) + (y - cy) < -1 ? 'H' : (x - cx) + (y - cy) < 2 ? 'L' : 'M'; // light from the top left

const FRAMES = {
  // HUD and menu panels: a round boss with an amethyst, and scrolls curling along both edges
  rosette: frameURL(40, BIG_BAND, 18, (x, y) => {
    const r = Math.hypot(x - 5.5, y - 5.5);
    if (r < 2.2) return x + y < 10 ? 'P' : 'p';
    if (r < 3.2) return 'd';
    if (r < 5.6) return lit(x, y, 5.5, 5.5);
    for (const [a, b] of [[x, y], [y, x]]) {
      if (b >= 7 && b <= 7 && a >= 7 && a <= 12) return 'M';
      if (ring(a, b, 13.5, 9.5, 1.3, 2.6) && !(a < 13.5 && b < 9.5)) return b < 9.5 ? 'L' : 'M';
    }
    return null;
  }),
  // a fleur-de-lis growing in from each corner
  fleur: frameURL(40, BIG_BAND, 18, (x, y) => {
    const t = (x + y) / 2, w = Math.abs(x - y) / 2;
    if (x < 6 && y < 6) return x < 5 && y < 5 && (x + y) % 2 === 0 && x > 1 && y > 1 ? 'L' : null;  // a little studded plate
    if (t >= 5.5 && t <= 11.5 && w <= 1.6 * Math.sin(Math.PI * (t - 5.5) / 6)) return w < 0.6 ? 'H' : 'L'; // centre petal
    if (t >= 5.5 && t < 7 && w <= 3.6) return 'M';                                                // the band across it
    for (const [a, b] of [[x, y], [y, x]]) if (ring(a, b, 11, 5.5, 1.2, 2.5) && b > 4.5) return b > 6 ? 'M' : 'L'; // the side petals curl out
    return null;
  }),
  // interlaced diamonds, like a carved knot, linked along the edges
  knot: frameURL(40, BIG_BAND, 18, (x, y) => {
    const m = Math.abs(x - 5.5) + Math.abs(y - 5.5);
    if (m < 1.6) return 'P';
    if (m >= 3 && m < 4.6) return (x + y) % 3 === 0 ? 'H' : 'L';
    for (const [a, b] of [[x, y], [y, x]]) {
      const n = Math.abs(a - 12) + Math.abs(b - 5.5);
      if (n >= 1.5 && n < 2.8) return 'M';
      if (b >= 5 && b <= 6 && a > 9 && a < 10.5) return 'M';
    }
    return null;
  }),
  // a skull on a round plate, with bones running along the edges (the end screen and pause)
  skull: frameURL(40, BIG_BAND, 18, (x, y) => {
    const SK = ['.LLLLL.', 'LHHLLLM', 'LddLddM', 'LddLddM', 'LLLdLLM', '.LMMML.', '.L.L.L.'];
    const sx = x - 2, sy = y - 2;
    if (sx >= 0 && sy >= 0 && sx < 7 && sy < 7) { const k = SK[sy][sx]; if (k !== '.') return k; }
    if (Math.hypot(x - 5, y - 5) < 6.2) return 'E';                                            // the plate
    for (const [a, b] of [[x, y], [y, x]]) {
      if (b >= 5 && b <= 6 && a >= 11 && a <= 14) return b === 5 ? 'L' : 'M';                 // a bone...
      if (a >= 14 && a <= 16 && b >= 4 && b <= 7 && !(a === 16 && (b === 5 || b === 6))) return b < 6 ? 'L' : 'M'; // ...with its knobbly end
    }
    return null;
  }),
  // trailing ivy: leaves along both edges from a small knotted stem
  ivy: frameURL(40, BIG_BAND, 18, (x, y) => {
    if (Math.abs(x - 4.5) + Math.abs(y - 4.5) < 2.6) return x + y < 9 ? 'L' : 'M';            // a small boss
    for (const [a, b] of [[x, y], [y, x]]) {
      if (b === 6 && a >= 7 && a <= 15) return 'M';                                            // stem
      for (const lx of [9, 14]) { const dx = a - lx, dy = b - 8.5; if (Math.abs(dx) + Math.abs(dy) * 1.4 < 2.6) return dx + dy < 0 ? 'L' : 'M'; } // leaves
    }
    return null;
  }),
};
// Small boxes: a 3-pixel band (edge, mid, dark) with a little corner piece.
const SMALL_BAND = ['E', 'M', 'd'];
const SMALL = {
  stud: frameURL(12, SMALL_BAND, 6, (x, y) => x < 4 && y < 4 ? (x === 0 || y === 0 || x === 3 || y === 3 ? 'k' : x + y < 3 ? 'H' : 'L') : null),
  diamond: frameURL(12, SMALL_BAND, 6, (x, y) => { const m = Math.abs(x - 2) + Math.abs(y - 2); return m < 1 ? 'H' : m < 2 ? 'L' : m < 3 && x < 5 && y < 5 ? 'E' : null; }),
  notch: frameURL(12, SMALL_BAND, 6, (x, y) => x + y < 2 ? '-' : x + y === 2 ? 'L' : x + y === 3 && x < 4 && y < 4 ? 'M' : null),
};
const root = document.documentElement.style;
for (const [k, v] of Object.entries(FRAMES)) root.setProperty('--f-' + k, v);
for (const [k, v] of Object.entries(SMALL)) root.setProperty('--s-' + k, v);
