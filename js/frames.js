// Plague Rat: gilded frames for the HUD bars, menu panels and the small boxes inside them (V33).
// Drawn pixel by pixel into small canvases at start-up and used as CSS border images (9-slice),
// so every box, whatever its size, gets the same ornate corners and beaded gold edges.
'use strict';

const GILT = { k: '#140c04', H: '#fff2b8', Y: '#f0cf72', G: '#c4902e', B: '#8a5e1c', D: '#4e3210', P: '#c05cff', p: '#6a2a9a', w: '#f6e6ff', s: '#2a1a08' };

function giltCanvas(size, paint) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const px = (x, y, col) => { if (!col) return; g.fillStyle = GILT[col] || col; g.fillRect(x, y, 1, 1); };
  // paint one corner (top-left) as a function of (x, y), then mirror it into the other three
  const quad = (fn, q) => { for (let y = 0; y < q; y++) for (let x = 0; x < q; x++) { const col = fn(x, y); if (!col) continue; px(x, y, col); px(size - 1 - x, y, col); px(x, size - 1 - y, col); px(size - 1 - x, size - 1 - y, col); } };
  paint(px, quad, size);
  return c.toDataURL();
}

// The big frame: a 5-pixel band (dark edge, bright lip, beaded gold, bronze, dark edge) and,
// at each corner, a round gold boss set with a purple jewel, with filigree scrolls curling inward.
const GILT_BAND = ['k', 'Y', 'bead', 'B', 'k']; // rows from the outside in
const giltBig = giltCanvas(40, (px, quad, S) => {
  const band = (along, d) => { // colour of the band d pixels in from the edge, at position `along`
    const r = GILT_BAND[d]; if (r !== 'bead') return r;
    const m = along % 4; return m === 1 ? 'H' : m === 2 ? 'Y' : 'G';
  };
  for (let i = 0; i < S; i++) for (let d = 0; d < 5; d++) { // the four beaded edges
    px(i, d, band(i, d)); px(i, S - 1 - d, band(i, d)); px(d, i, band(i, d)); px(S - 1 - d, i, band(i, d));
  }
  quad((x, y) => {
    const dx = x - 5.5, dy = y - 5.5, r = Math.hypot(dx, dy);
    if (r < 2.2) return dx < -0.5 && dy < -0.5 ? 'w' : dx + dy > 1 ? 'p' : 'P';            // the jewel
    if (r < 3.3) return 'k';                                                                // its setting
    if (r < 5.6) return dx + dy < -2 ? 'H' : dx + dy < 1 ? 'Y' : dx + dy < 4 ? 'G' : 'B';    // the gold boss, lit from the top left
    if (r < 6.6) return 'k';
    // filigree: two scrolls running along the band from the boss, each ending in a little curl
    for (const [ax, ay] of [[x, y], [y, x]]) {
      if (ay >= 6 && ay <= 7 && ax >= 7 && ax <= 12) return ay === 6 ? 'Y' : 'B';           // stem
      const cx = ax - 13.5, cy = ay - 8.5, cr = Math.hypot(cx, cy);
      if (cr > 1.2 && cr < 2.6 && !(cx < 0 && cy < 0)) return cy < 0 ? 'Y' : 'G';           // curl
      if (Math.abs(cr - 2.6) < 0.5 && !(cx < 0 && cy < 0)) return 'k';
    }
    if (x === y && x >= 7 && x <= 9) return 'G';                                            // a spur on the diagonal
    if (x === y && x === 10) return 'Y';
    return null;
  }, 18);
});

// The slim frame for small boxes inside panels: a 3-pixel gold band with a stud at each corner.
const giltSmall = giltCanvas(12, (px, quad, S) => {
  for (let i = 0; i < S; i++) for (const [d, c] of [[0, 'k'], [1, 'Y'], [2, 'B']]) { px(i, d, c); px(i, S - 1 - d, c); px(d, i, c); px(S - 1 - d, i, c); }
  quad((x, y) => (x < 4 && y < 4) ? (x === 0 || y === 0 || x === 3 || y === 3 ? 'k' : x + y < 3 ? 'H' : 'G') : null, 6);
});

document.documentElement.style.setProperty('--gilt', `url(${giltBig})`);
document.documentElement.style.setProperty('--gilt-s', `url(${giltSmall})`);
