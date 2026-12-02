// Plague Rat: logo, opening story and intro jingle.
'use strict';

// ---------------------------------------------------------------------------
// V10 + A6: the opening story, shown once per launch before the title screen.
// Side-on vignettes on a 240x135 stage, scaled to fit. Any key or tap skips.
// ---------------------------------------------------------------------------
const STAGE_W = 480, STAGE_H = 270, CUT_END = 2.0 + 3.2 + 3.0 + 3.4 + 3.9 + 2.9 + 3.1 + 3.6 + 6 * 0.6 + 5.0; // the comic page (CUT_SHOTS below), the title over the last panel, then the glide into the menu
const stage = makeCanvas(STAGE_W, STAGE_H), sc = stage.getContext('2d');
sc.imageSmoothingEnabled = false;
const cut = { t: 0, parts: [], bus: null, bg: {} };

const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
const span = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
function linePx(g, x0, y0, x1, y1, col) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy; g.fillStyle = col;
  for (;;) { g.fillRect(x0, y0, 1, 1); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
}

// ---- V10/V13 hi-res cutscene art: shared shape helpers ---------------------
function ell(g, cx, cy, rx, ry, col) { // pixel-quantised filled ellipse
  g.fillStyle = col;
  const R = Math.ceil(ry);
  for (let y = -R; y <= R; y++) {
    const k = 1 - (y * y) / (ry * ry); if (k < 0) continue;
    const w = Math.round(rx * Math.sqrt(k));
    g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
  }
}
function thick(g, x0, y0, x1, y1, w, col) { // a limb: a line of squares
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  g.fillStyle = col;
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; g.fillRect(Math.round(x - w / 2), Math.round(y - w / 2), w, w); }
}
function edge(g, pts, col, closed = true) { for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; linePx(g, a[0], a[1], b[0], b[1], col); } }

// V18: the opening story is drawn like a bright storybook pixel painting: flat colour with one
// A brown street rat, side on (~44x20). Origin at its feet; dir 1 faces right.
// V19: the first scene is the designer's painted street (assets/intro-street.jpg), shown as it is.
// The townsfolk stay put; only the rat moves, scurrying between them, shooed and kicked away.
const STREET_IMG = { img: new Image(), bg: null, rat: null, k: STAGE_W / 1408, y0: (STAGE_H - 768 * STAGE_W / 1408) / 2 };
STREET_IMG.img.src = 'assets/intro-street.jpg';
Promise.all([STREET_IMG.img.decode?.(), document.fonts?.load('600 12px "Pixelify Sans"')]).then(prepStreetImage).catch(() => {});
function prepStreetImage() {
  const im = STREET_IMG.img;
  if (!im.naturalWidth) return;
  // the backdrop, with the painted rat covered by a patch of flagstones from further along the street
  const bg = makeCanvas(1408, 768), g = bg.getContext('2d');
  g.drawImage(im, 0, 0); g.drawImage(im, 300, 683, 120, 62, 870, 683, 120, 62);
  paintTavernSign(g);
  STREET_IMG.bg = bg;
  // the painted rat itself, cut out from the pavement, becomes the rat we animate
  try {
    const r = makeCanvas(116, 62), rg = r.getContext('2d');
    rg.drawImage(im, 872, 684, 116, 62, 0, 0, 116, 62);
    const d = rg.getImageData(0, 0, 116, 62), p = d.data;
    for (let i = 0; i < p.length; i += 4) { // keep the brown fur and dark outline; drop pale or grey-blue pavement
      const l = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2];
      if (l > 125 || (p[i + 2] >= p[i] - 4 && l > 66)) p[i + 3] = 0;
    }
    rg.putImageData(d, 0, 0);
    STREET_IMG.rat = r;
  } catch (e) { STREET_IMG.rat = null; } // pixels unreadable (e.g. opened from a file): the drawn rat stands in
}
// The painting's tavern sign is repainted to read THE RAT & CROWN: the old lettering is covered with
// the board's green, then chunky cream capitals are drawn on, sheared to follow the sign's slant.
function paintTavernSign(g) {
  const SLOPE = 0.2;
  g.fillStyle = '#45603b';
  g.beginPath(); g.moveTo(199, 126); g.lineTo(534, 193); g.lineTo(536, 229); g.lineTo(199, 181); g.closePath(); g.fill();
  const t = makeCanvas(140, 20), tg = t.getContext('2d');
  tg.font = '600 11px "Pixelify Sans", ui-monospace, monospace'; tg.textBaseline = 'top'; tg.fillStyle = '#dccb92';
  const text = 'THE RAT & CROWN', w = Math.ceil(tg.measureText(text).width); tg.fillText(text, 1, 2);
  const d = tg.getImageData(0, 0, 140, 20); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 100 ? 255 : 0; tg.putImageData(d, 0, 0); // hard pixel edges
  const f = w * 3 <= 322 ? 3 : 2, cx = 369, x0 = Math.round(cx - (w * f) / 2);
  g.save(); g.imageSmoothingEnabled = false; g.setTransform(1, SLOPE, 0, 1, 0, 0);
  g.drawImage(t, 0, 0, w + 2, 20, x0, Math.round(183 - SLOPE * cx - 7 * f), (w + 2) * f, 20 * f); // centred on the board
  g.restore();
}
// V20: the sewer is painted to match the street painting: drawn on a coarse 352x192 grid (one cell =
// The street at night for the title, its windows about to glow plague-purple.
function paintNightStreet(bg) {
  const c = makeCanvas(1408, 768), g = c.getContext('2d');
  g.drawImage(bg, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = '#3c3266'; g.fillRect(0, 0, 1408, 768);
  const sky = g.createLinearGradient(0, 0, 0, 768); sky.addColorStop(0, '#7a6aa0'); sky.addColorStop(1, '#c8c0e0');
  g.fillStyle = sky; g.fillRect(0, 0, 1408, 768);
  g.globalCompositeOperation = 'source-over';
  return c;
}
const NIGHT_GLOWS = [ // windows, the tavern door and the lantern, in the painting's pixels
  [40, 300, 60], [290, 60, 50], [520, 60, 50], [245, 380, 70], [480, 340, 70], [700, 230, 40], [785, 215, 40], [870, 200, 40],
  [1020, 280, 35], [1075, 260, 30], [1160, 160, 45], [1300, 120, 50], [1290, 330, 50],
];

// Rats in every scene use the rat from the painting: brown, plague-purple, or the near-black Rat King.
function recolourRat(src, fn) {
  const c = makeCanvas(src.width, src.height), g = c.getContext('2d'); g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; const l = (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 140; const [r, gg, b] = fn(Math.min(1.2, l)); p[i] = r; p[i + 1] = gg; p[i + 2] = b; }
  g.putImageData(d, 0, 0); return c;
}
// V10 (revised): the opening story is the designer's comic, "The Rat's Revenge", laid out as a page of seven
// panels, each with a line of narration. A camera opens on the whole page, then flies from panel to panel in reading order:
// it eases between them with a slight pull-back (so the page shows in between) and a tilt, drifts and pushes in
// while each panel is read, jolts on the kick and punches in on the last panel, then pulls back out to the whole
// page before the title. Any key or tap skips.
const COMIC = Array.from({ length: 7 }, (_, i) => { const im = new Image(); im.src = `assets/intro/panel${i + 1}.jpg`; return im; });
const CUT_NARRATION = [ // V10: the story, one caption per panel
  'For as long as anyone could remember, the people of the city kicked us from their streets.',
  'They swept us from their markets and cursed us as filth.',
  'Down in the dark beneath the city, we gathered. Our patience was at an end.',
  'Our king swore that the humans would pay for their cruelty. We would bring them a sickness.',
  'And so he sent his children out through the tunnels.',
  'We gorged on rot and filth until the plague ran in our blood.',
  'Then we poured into the streets. Too late, the city learned its mistake.',
];
const PAGE = (() => { // the page layout in world units: three rows of 3, 2 and 2 panels
  const CW = 1160, CH = 860, G = 44, M = 60, TH = 0, W = M * 2 + CW * 3 + G * 2, H = M * 2 + TH + CH * 3 + G * 2, cells = [];
  [[0, 0], [1, 0], [2, 0], [0.5, 1], [1.5, 1], [0.5, 2], [1.5, 2]].forEach(([c, r]) => cells.push({ x: M + c * (CW + G), y: M + TH + r * (CH + G), w: CW, h: CH }));
  return { W, H, M, TH, cells };
})();
const PANEL_HOLD = [3.2, 3.0, 3.4, 3.9, 2.9, 3.1, 3.6];      // seconds on each panel: time to read its bubble and its caption
const TITLE_HOLD = 5.0;                                        // the camera stays on the last panel while the title shows over it
const PANEL_TILT = [-1.2, 1.0, -0.8, 0.6, -1.0, 0.8, 1.1];   // degrees
const CUT_SHOTS = (() => { // the camera's timeline: [start, duration, kind, panel]
  const out = []; let t = 0; const add = (d, kind, i) => { out.push([t, d, kind, i]); t += d; };
  add(1.1, 'page'); add(0.9, 'move', 0);
  PANEL_HOLD.forEach((h, i) => { add(h + (i === PANEL_HOLD.length - 1 ? TITLE_HOLD : 0), 'hold', i); if (i < PANEL_HOLD.length - 1) add(0.6, 'move', i + 1); });
  return out;
})();
const PANEL_AT = PANEL_HOLD.map((_, i) => CUT_SHOTS.find(s => s[2] === 'hold' && s[3] === i)[0]);
const TITLE_AT = PANEL_AT[PANEL_AT.length - 1] + PANEL_HOLD[PANEL_HOLD.length - 1]; // the title comes up over the last panel
let parchment = null;
function paintParchment() { // aged paper at a quarter of the page's size: blotches, fibres, darker edges
  const w = PAGE.W >> 2, h = PAGE.H >> 2, c = makeCanvas(w, h), g = c.getContext('2d'), rng = mulberry32(1347);
  g.fillStyle = '#dccaa2'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { g.globalAlpha = 0.05 + rng() * 0.07; g.fillStyle = rng() < 0.5 ? '#b89c70' : '#efe2c2'; const r = 4 + rng() * 26; g.beginPath(); g.arc(rng() * w, rng() * h, r, 0, 7); g.fill(); }
  for (let i = 0; i < 2500; i++) { g.globalAlpha = 0.12 + rng() * 0.15; g.fillStyle = rng() < 0.6 ? '#a88a5c' : '#f4ead0'; g.fillRect(rng() * w | 0, rng() * h | 0, 1 + (rng() < 0.3), 1); }
  g.globalAlpha = 1;
  const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.65); v.addColorStop(0, 'rgba(90,60,30,0)'); v.addColorStop(1, 'rgba(90,60,30,.35)');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
  return c;
}
const LASTP = 6; // the last panel: punched in on, and pulled back from
const easeIO = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
function cutCamera(t, VW, VH) { // where the camera is at time t: centre, zoom (screen px per page unit), tilt
  const portrait = VW / VH < 1.2;
  const page = { x: PAGE.W / 2, y: PAGE.H / 2, z: Math.min(VW / PAGE.W, VH / PAGE.H) * (portrait ? 0.97 : 0.92), r: 0 };
  const on = i => { const c = PAGE.cells[i]; return { x: c.x + c.w / 2, y: c.y + c.h / 2, z: Math.min(VW * (portrait ? 0.98 : 0.84) / c.w, VH * (portrait ? 0.6 : 0.84) / c.h), r: PANEL_TILT[i] * Math.PI / 180 }; };
  const shot = CUT_SHOTS.find(s => t < s[0] + s[1]) || CUT_SHOTS[CUT_SHOTS.length - 1];
  const [s0, d, kind, i] = shot, k = Math.max(0, Math.min(1, (t - s0) / d));
  if (kind === 'page') return page;
  if (kind === 'hold') { // read the panel: a slow push and drift, more on the big speech; a jolt on the kick; a punch on the last
    const c = on(i), e = k * (2 - k), push = i === 3 ? 0.1 : 0.05, dir = i % 2 ? -1 : 1;
    let z = c.z * (1 + push * e), x = c.x + dir * 30 * e, y = c.y - 12 * e;
    if (i === LASTP) z *= 1 + 0.12 * Math.max(0, 1 - (t - s0) / 0.35) ** 2;                      // punch in
    const jolt = i === 0 ? Math.max(0, 1 - Math.abs(t - s0 - 0.55) / 0.3) : i === LASTP ? Math.max(0, 1 - (t - s0) / 0.4) : 0;
    if (jolt) { x += Math.sin(t * 90) * 14 * jolt; y += Math.cos(t * 77) * 10 * jolt; }
    return { x, y, z, r: c.r + dir * 0.004 * e };
  }
  // a move: from the last panel (or the page) to the next (or back to the page), pulling back on the way
  const from = kind === 'move' && i > 0 ? (() => { const c = on(i - 1), dir = (i - 1) % 2 ? -1 : 1, push = i - 1 === 3 ? 0.1 : 0.05; return { x: c.x + dir * 30, y: c.y - 12, z: c.z * (1 + push), r: c.r }; })() : kind === 'out' ? (() => { const c = on(LASTP); return { x: c.x - 30, y: c.y - 12, z: c.z * 1.05, r: c.r }; })() : page;
  const to = kind === 'out' ? page : on(i), e = easeIO(k), arc = kind === 'move' && i > 0 ? 1 - 0.22 * Math.sin(Math.PI * k) : 1;
  return { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, z: Math.exp(Math.log(from.z) + (Math.log(to.z) - Math.log(from.z)) * e) * arc, r: from.r + (to.r - from.r) * e };
}
// V10: the narration for the panel being read, in a comic caption box: under the panel on a phone held upright,
// over its foot on a wider screen. It fades in once the camera has arrived and out as it leaves.
function drawNarration(g, t, cam, VW, VH) {
  const shot = CUT_SHOTS.find(s => s[2] === 'hold' && t >= s[0] - 0.1 && t < s[0] + s[1] + 0.2); if (!shot) return;
  const [s0, d0, , i] = shot, d = Math.min(d0, TITLE_AT - s0 - 0.2), a = Math.min(1, (t - s0 + 0.1) / 0.35, (s0 + d + 0.2 - t) / 0.3); if (a <= 0) return;
  const portrait = VW / VH < 1.2, fs = Math.round(Math.max(15, Math.min(21, VW * (portrait ? 0.046 : 0.024)))), pad = Math.round(fs * 0.7);
  const bw = Math.min(VW - 28, portrait ? VW - 28 : 620), lh = Math.round(fs * 1.3);
  g.font = `${fs}px Tiny5, 'Pixelify Sans', monospace`;
  const words = CUT_NARRATION[i].split(' '), lines = []; let line = '';
  for (const w of words) { const tryL = line ? line + ' ' + w : w; if (g.measureText(tryL).width > bw - pad * 2 && line) { lines.push(line); line = w; } else line = tryL; }
  if (line) lines.push(line);
  const bh = lines.length * lh + pad * 2 - (lh - fs), c = PAGE.cells[i], panelBottom = VH / 2 + c.h * cam.z / 2;
  const bx = Math.round((VW - bw) / 2), by = Math.round(portrait ? Math.min(VH - bh - 20, panelBottom + 22) : VH - bh - 24);
  g.globalAlpha = a;
  g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(bx + 5, by + 5, bw, bh);
  g.fillStyle = '#16100c'; g.fillRect(bx - 3, by - 3, bw + 6, bh + 6);
  g.fillStyle = '#ecd9a6'; g.fillRect(bx, by, bw, bh);                                     // the yellowed caption box of a comic
  g.fillStyle = '#d8c088'; g.fillRect(bx, by + bh - 3, bw, 3);
  g.fillStyle = '#1c140e'; g.textBaseline = 'top'; g.textAlign = 'center';
  lines.forEach((l, k) => g.fillText(l, VW / 2, by + pad + k * lh));
  g.globalAlpha = 1; g.textAlign = 'left';
}
function drawCutscene(dt) {
  cut.t += dt;
  const t = cut.t;
  const cc = $('cutCanvas'), VW = window.innerWidth, VH = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cc.width !== Math.round(VW * dpr) || cc.height !== Math.round(VH * dpr)) { cc.width = Math.round(VW * dpr); cc.height = Math.round(VH * dpr); }
  const g = cc.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#0b0907'; g.fillRect(0, 0, VW, VH);
  if (!parchment) parchment = paintParchment();
  const cam = cutCamera(Math.min(t, CUT_END - 0.01), VW, VH);
  g.save();
  g.translate(VW / 2, VH / 2); g.rotate(cam.r); g.scale(cam.z, cam.z); g.translate(-cam.x, -cam.y);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(24, 24, PAGE.W, PAGE.H);                       // the page's shadow
  g.drawImage(parchment, 0, 0, PAGE.W, PAGE.H);
  PAGE.cells.forEach((c, i) => {
    const im = COMIC[i]; if (!im.complete || !im.naturalWidth) return;
    const s = Math.min(c.w / im.naturalWidth, c.h / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s, x = c.x + (c.w - w) / 2, y = c.y + (c.h - h) / 2;
    g.fillStyle = '#16100c'; g.fillRect(x - 9, y - 9, w + 18, h + 18);                      // the ink border
    g.drawImage(im, x, y, w, h);
  });
  // while a panel is read, the rest of the page dims, so the eye (and the caption) rests on it
  const hold = CUT_SHOTS.find(s => s[2] === 'hold' && t >= s[0] && t < s[0] + s[1]);
  if (hold) {
    const c = PAGE.cells[hold[3]], k = Math.min(1, (t - hold[0]) / 0.3, (hold[0] + hold[1] - t) / 0.3);
    g.fillStyle = `rgba(8,6,4,${(0.78 * k).toFixed(3)})`; g.beginPath();
    g.rect(-PAGE.W, -PAGE.H, PAGE.W * 3, PAGE.H * 3); g.rect(c.x - 12, c.y - 12, c.w + 24, c.h + 24); g.fill('evenodd');
  }
  g.restore();
  const v = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.max(VW, VH) * 0.75); // vignette
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = v; g.fillRect(0, 0, VW, VH);
  drawNarration(g, t, cam, VW, VH);
  const fade = t < 0.4 ? 1 - t / 0.4 : t > TITLE_AT ? Math.min(1, (t - TITLE_AT) / 1.4) : 0; // in from black; the last panel fades away as the title appears
  if (fade > 0) { g.fillStyle = `rgba(11,9,7,${fade.toFixed(3)})`; g.fillRect(0, 0, VW, VH); }
  const capEl = $('cutCaption'); if (capEl.dataset.text) { capEl.dataset.text = ''; capEl.textContent = ''; capEl.classList.remove('show'); }
  if (t > TITLE_AT + 0.2 && !$('cutTitle').classList.contains('show')) centreInk();
  $('cutTitle').classList.toggle('show', t > TITLE_AT + 0.2);
  if (t >= CUT_END) endCutscene();
}

// A7: an original 90s-console-style startup sound for the Pixel Mullet logo, timed
// to the video: an airy swell under the typing, a deep boom and crystal shimmer as
// the mullet appears, a rising chime per letter of the wordmark, then a warm chord bloom.
let logoBus = null;
function playLogoSting(videoTime) {
  if (!actx) return;
  if (!music.gain) setupMusicGraph();
  music.gain.gain.cancelScheduledValues(actx.currentTime);
  music.gain.gain.setValueAtTime(musicOff ? 0 : 1, actx.currentTime);
  const bus = actx.createGain(); bus.connect(music.gain); logoBus = bus;
  const dry = actx.createGain(), wet = actx.createGain(), rev = actx.createConvolver();
  rev.buffer = music.rev.buffer; dry.connect(bus); wet.gain.value = 0.6; wet.connect(rev); rev.connect(bus);
  const V = CONFIG.musicVolume, T0 = actx.currentTime - videoTime, at = s => Math.max(actx.currentTime, T0 + s);
  const osc = (type, f, t, dur, peak, attack, out, detune = 0) => {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05); return o;
  };
  const both = actx.createGain(); both.connect(dry); both.connect(wet);
  const bell = (f, t, vol, dur = 1.6) => { osc('sine', f, t, dur, vol, 0.004, both); osc('sine', f * 3.5, t, dur * 0.4, vol * 0.35, 0.002, both); osc('sine', f * 2.01, t, dur * 0.7, vol * 0.25, 0.003, both); };
  // 1. the swell: a dark synth chord opening up through a slowly rising filter
  const sw = actx.createBiquadFilter(); sw.type = 'lowpass'; sw.Q.value = 6;
  sw.frequency.setValueAtTime(160, at(0)); sw.frequency.exponentialRampToValueAtTime(2400, at(3.2)); sw.frequency.exponentialRampToValueAtTime(300, at(3.6));
  const swg = actx.createGain(); swg.gain.setValueAtTime(0.0001, at(0)); swg.gain.linearRampToValueAtTime(V * 1.2, at(2.8)); swg.gain.exponentialRampToValueAtTime(0.0001, at(3.7));
  sw.connect(swg); swg.connect(dry); swg.connect(wet);
  for (const [n, d] of [[36, -7], [43, 6], [48, -4], [55, 8]]) { const o = actx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = d; o.connect(sw); o.start(at(0)); o.stop(at(3.8)); }
  // typing ticks under the text (about 0.5 s to 3.0 s)
  for (let t = 0.55, i = 0; t < 3.0; t += 0.08, i++) if (i % 5 !== 4) osc('square', 1800 + (i * 97) % 400, at(t), 0.03, V * 0.35, 0.002, dry);
  // 2. the mullet appears: a deep boom, a falling whoosh and a crystal shimmer
  const B = 3.3;
  osc('sine', 70, at(B), 1.8, V * 6, 0.005, dry).frequency.exponentialRampToValueAtTime(38, at(B) + 1.2);
  const nz = actx.createBufferSource(); nz.buffer = music.noise; nz.loop = true;
  const nf = actx.createBiquadFilter(); nf.type = 'bandpass'; nf.Q.value = 0.8; nf.frequency.setValueAtTime(5000, at(B)); nf.frequency.exponentialRampToValueAtTime(300, at(B) + 1.4);
  const ng = actx.createGain(); ng.gain.setValueAtTime(V * 2, at(B)); ng.gain.exponentialRampToValueAtTime(0.0001, at(B) + 1.5);
  nz.connect(nf); nf.connect(ng); ng.connect(dry); ng.connect(wet); nz.start(at(B)); nz.stop(at(B) + 1.6);
  [84, 88, 91, 96, 100].forEach((n, i) => bell(hz(n), at(B + 0.05 + i * 0.045), V * 0.9, 2.2));
  // 3. a rising chime for each letter of PIXEL MULLET (about 3.9 s to 6.0 s)
  [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96].forEach((n, i) => bell(hz(n), at(3.9 + i * 0.19), V * 1.7, 1.2));
  // 4. the bloom: a lush, wide chord with a shimmering top, fading out with the video
  const C = 6.2, chord = [48, 55, 60, 64, 67, 71, 74];
  const pf = actx.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.setValueAtTime(600, at(C)); pf.frequency.exponentialRampToValueAtTime(3200, at(C + 1.2));
  const pg = actx.createGain(); pg.gain.setValueAtTime(0.0001, at(C)); pg.gain.linearRampToValueAtTime(V * 0.9, at(C + 0.6)); pg.gain.setValueAtTime(V * 0.9, at(C + 1.8)); pg.gain.exponentialRampToValueAtTime(0.0001, at(10.2));
  pf.connect(pg); pg.connect(dry); pg.connect(wet);
  for (const n of chord) for (const d of [-9, 9]) { const o = actx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = d; o.connect(pf); o.start(at(C)); o.stop(at(10.3)); }
  osc('sine', hz(36), at(C), 4, V * 3, 0.05, dry);
  [96, 100, 103, 107, 108].forEach((n, i) => bell(hz(n), at(C + 0.15 + i * 0.12), V * 0.5, 2.5));
}
function stopLogoSting() {
  if (!logoBus) return;
  const b = logoBus, t = actx.currentTime; logoBus = null;
  b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0, t + 0.25);
  setTimeout(() => b.disconnect(), 400);
}

// V14: the Pixel Mullet studio logo plays first (silent video), then the story.
let logoTimer = null;
function beginLogo() {
  if (state !== 'splash') return;
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } } // unlock sound inside the tap
  actx?.resume?.();
  $('splash').hidden = true; $('logoLayer').hidden = false;
  state = 'logo';
  const v = $('logoVideo');
  v.onended = finishLogo; v.onerror = finishLogo;
  v.onplaying = () => { if (state === 'logo' && !logoBus) playLogoSting(v.currentTime); }; // A7: sound locked to the picture
  const srcs = v.querySelectorAll('source'); srcs[srcs.length - 1].onerror = finishLogo; // every source failed
  try { v.currentTime = 0; } catch (e) { /* not loaded yet */ }
  const p = v.play(); if (p && p.catch) p.catch(finishLogo);
  logoTimer = setTimeout(finishLogo, 12000); // never get stuck if the video stalls
}
function finishLogo() {
  if (state !== 'logo') return;
  clearTimeout(logoTimer);
  const v = $('logoVideo'); v.pause();
  if (!v.ended) stopLogoSting(); else logoBus = null; // a skip cuts the sting short
  $('logoLayer').hidden = true;
  beginCutscene();
}

function beginCutscene() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
  actx?.resume?.();
  hideScreens(); $('splash').hidden = true; setFramed(false); mini.hidden = true; stickEl.hidden = true;
  Object.keys(cut).forEach(k => { if (/^(s\d[a-c]|p\d+|crown)$/.test(k)) delete cut[k]; });
  cut.t = 0; cut.parts = [];
  $('cutLayer').hidden = false;
  state = 'cutscene';
  playIntroJingle();
}
function endCutscene(skipped) {
  if (state !== 'cutscene') return;
  if (skipped && cut.bus) { const t = actx.currentTime; cut.bus.gain.cancelScheduledValues(t); cut.bus.gain.setValueAtTime(cut.bus.gain.value, t); cut.bus.gain.linearRampToValueAtTime(0, t + 0.3); }
  const bus = cut.bus; cut.bus = null; setTimeout(() => bus && bus.disconnect(), skipped ? 400 : 4000); // let the last chord ring
  $('cutCaption').textContent = ''; $('cutCaption').dataset.text = '';
  const layer = $('cutLayer'), title = $('cutTitle'), cv = $('cutCanvas');
  if (skipped || !title.classList.contains('show')) { layer.hidden = true; title.classList.remove('show'); showTitle(); return; }
  // V10: the intro's title glides up into the menu's logo while the comic fades away to reveal the title screen
  showTitle(true);
  const logo = document.querySelector('.m-logo'); logo.style.visibility = 'hidden';
  const a = title.getBoundingClientRect(), b = logo.getBoundingClientRect();
  layer.style.background = 'transparent'; cv.style.transition = 'opacity .9s'; cv.style.opacity = '0';
  title.style.transition = 'transform 1.2s cubic-bezier(.45,0,.25,1)'; // shrinks from its larger intro size to the logo's as it glides
  title.style.transform = `translate(${(b.left + b.width / 2) - (a.left + a.width / 2)}px, ${(b.top + b.height / 2) - (a.top + a.height / 2)}px) scale(1)`;
  setTimeout(() => {
    logo.style.visibility = ''; layer.hidden = true; title.classList.remove('show');
    title.style.transition = 'none'; title.style.transform = ''; cv.style.transition = ''; cv.style.opacity = ''; layer.style.background = '';
    requestAnimationFrame(() => { title.style.transition = ''; });
    startMusic('menu'); // after the intro's last chord
  }, 1250);
}

// A6: the intro jingle, scored to the cutscene's timeline (seconds from its start).
function playIntroJingle() {
  if (!actx) return;
  if (!music.gain) setupMusicGraph();
  music.gain.gain.cancelScheduledValues(actx.currentTime);
  music.gain.gain.setValueAtTime(musicOff ? 0 : 1, actx.currentTime);
  const bus = actx.createGain(); bus.connect(music.gain); cut.bus = bus;
  const dry = actx.createGain(), wet = actx.createGain(), rev = actx.createConvolver();
  rev.buffer = music.rev.buffer; dry.connect(bus); wet.gain.value = 0.35; wet.connect(rev); rev.connect(bus);
  const saved = [music.dry, music.wet]; music.dry = dry; music.wet = wet;
  const T0 = actx.currentTime + 0.1, V = CONFIG.musicVolume, at = s => T0 + s, N = NOTE_NUM;
  const tune = (start, E, notes, octave = 0, vol = V) => { let t = start; for (const [n, len] of notes) { if (n) INST.lead(at(t), N(n) + octave, len * E, vol); t += len * E; } return t; };
  const sweep = (t, dur, f0, f1, vol) => { // filtered-noise whoosh or riser
    const s = actx.createBufferSource(); s.buffer = music.noise; s.loop = true;
    const f = filt('bandpass', f0, 1.2), g = actx.createGain();
    f.frequency.setValueAtTime(f0, at(t)); f.frequency.exponentialRampToValueAtTime(f1, at(t + dur));
    g.gain.setValueAtTime(0.0001, at(t)); g.gain.exponentialRampToValueAtTime(vol, at(t + dur * 0.85)); g.gain.exponentialRampToValueAtTime(0.0001, at(t + dur));
    s.connect(f); f.connect(g); g.connect(dry); g.connect(wet); s.start(at(t)); s.stop(at(t + dur + 0.05));
  };
  const A = ACT_TONES, P = PANEL_AT; // scored to the comic's panels: music only, no sound effects
  // The page and the street (panels 1-2): a slow, low statement of the rhyme over a drone
  INST.pad(at(0.1), [45, 52], P[1] - 0.1, V * 0.3); INST.pad(at(P[1]), [50, 57], P[2] - P[1], V * 0.3);
  INST.bass(at(0.1), 33, P[1] - 0.2, V * 1.5); INST.bass(at(P[1]), 38, P[2] - P[1] - 0.1, V * 1.5);
  tune(P[0] - 0.4, 0.3, [['G3', 2], ['G3', 1], ['E3', 2], ['A3', 1], ['G3', 3], ['E3', 3], ['A3', 2], ['A3', 1], ['G3', 3], ['A3', 2], ['A3', 1], ['G3', 3]], 0, V * 0.8);
  // The sewer (panels 3-5): a cold drone over a slow, steady pulse
  INST.pad(at(P[2]), [45, 52, 57], P[5] - P[2], V * 0.32); INST.bass(at(P[2]), 33, P[5] - P[2] - 0.1, V * 1.2);
  for (let b = P[2]; b < P[5] - 0.2; b += 0.9) { INST.kick(at(b), V * 2.4); INST.kick(at(b + 0.26), V * 1.6); }
  tune(P[3], 0.26, [['E4', 3], ['D4', 3], ['C4', 3], ['B3', 3], ['A3', 6]], 0, V * 0.6);
  // The sickness gathers (panels 6-7): the chords climb and the bass quickens into the last panel
  const climb = [[P[5], 'Am'], [P[5] + (P[6] - P[5]) / 2, 'F'], [P[6], 'G'], [P[6] + (TITLE_AT - P[6]) / 2, 'E']];
  climb.forEach(([s0, c], i, arr) => {
    const end = i + 1 < arr.length ? arr[i + 1][0] : TITLE_AT;
    INST.pad(at(s0), A[c], end - s0, V * (0.25 + i * 0.05));
    const step = lerp(0.3, 0.14, i / (arr.length - 1));
    for (let b = s0; b < end - 0.01; b += step) INST.bass(at(b), ACT_ROOT[c] + (i === arr.length - 1 && ((b - s0) / step | 0) % 2 ? 12 : 0), step * 0.9, V * (1.4 + i * 0.2));
  });
  tune(P[5] + 0.2, 0.2, [['G4', 2], ['G4', 1], ['E4', 2], ['A4', 1], ['G4', 3], ['E4', 3]], 0, V * 0.9);
  for (let b = P[6]; b < TITLE_AT - 0.1; b += 0.28) { INST.kick(at(b), V * 3); if (((b - P[6]) / 0.28 | 0) % 2) INST.snare(at(b), V * 1.6); }
  const TT = TITLE_AT + 0.2;
  INST.crash(at(TT), V * 1.8);
  const E = 0.15;
  const end = tune(TT, E, [['G4', 2], ['G4', 1], ['E4', 2], ['A4', 1], ['G4', 3], ['E4', 3], ['A4', 2], ['A4', 1], ['G4', 3], ['A4', 2], ['A4', 1], ['G4', 3], ['G4', 2], ['G4', 1], ['G4', 3]], 0, V * 1.05);
  tune(TT, E, [['E4', 2], ['E4', 1], ['C4', 2], ['F4', 1], ['E4', 3], ['C4', 3], ['F4', 2], ['F4', 1], ['E4', 3], ['F4', 2], ['F4', 1], ['E4', 3], ['D4', 2], ['D4', 1], ['B3', 3]], 0, V * 0.45);
  const chords = ['Am', 'Am', 'F', 'F', 'E'];
  for (let k = 0; k * E < end - TT; k++) {
    const t = TT + k * E, pos = k % 6, c = chords[Math.min(chords.length - 1, Math.floor(k / 6))];
    if (pos === 0 || pos === 3) INST.kick(at(t), V * 4);
    if (pos === 3) INST.snare(at(t), V * 2.2);
    INST.hat(at(t), V * (pos % 3 === 0 ? 1.3 : 0.7));
    INST.bass(at(t), ACT_ROOT[c] + (pos % 2 ? 12 : 0), E * 0.9, V * 2);
  }
  INST.kick(at(end), V * 5); INST.crash(at(end), V * 2); INST.snare(at(end), V * 2);
  INST.lead(at(end), N('A4'), 1.6, V * 1.1); INST.lead(at(end), N('A5'), 1.6, V * 0.4);
  INST.pad(at(end), [45, 52, 57, 60, 64], 2.2, V * 0.45); INST.bass(at(end), 33, 2.0, V * 2.4);
  [music.dry, music.wet] = saved;
}
