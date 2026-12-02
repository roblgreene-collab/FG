// Plague Rat: logo, opening story and intro jingle.
'use strict';

// ---------------------------------------------------------------------------
// V10 + A6: the opening story, shown once per launch before the title screen.
// Side-on vignettes on a 240x135 stage, scaled to fit. Any key or tap skips.
// ---------------------------------------------------------------------------
const STAGE_W = 480, STAGE_H = 270, CUT_END = 35.4; // the comic's nine panels (0.4-30.4 s, PANEL_DUR below), then the title and its fanfare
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
// V10 (revised): the opening story is the designer's comic, "The Rat's Revenge": its nine panels in turn,
// each slowly pushing in inside a fixed frame, crossfading to the next, then the title. Any key or tap skips.
const COMIC = Array.from({ length: 9 }, (_, i) => { const im = new Image(); im.src = `assets/intro/panel${i + 1}.jpg`; return im; });
const PANEL_DUR = [3.2, 3.4, 3.2, 4.4, 3.4, 2.8, 2.8, 2.8, 4.0]; // longer where there is more to read
const PANEL_AT = PANEL_DUR.reduce((a, d) => (a.push(a[a.length - 1] + d), a), [0.4]); // start of each panel (the last entry: the title)
const TITLE_AT = PANEL_AT[9], XFADE = 0.5;
function drawCutscene(dt) {
  cut.t += dt;
  const t = cut.t;
  const cc = $('cutCanvas'), CW = window.innerWidth, CH = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cc.width !== Math.round(CW * dpr) || cc.height !== Math.round(CH * dpr)) { cc.width = Math.round(CW * dpr); cc.height = Math.round(CH * dpr); }
  const g = cc.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#0b0907'; g.fillRect(0, 0, CW, CH);
  const drawPanel = (i, alpha) => {
    const im = COMIC[i]; if (!im.complete || !im.naturalWidth || alpha <= 0) return;
    const w = im.naturalWidth, h = im.naturalHeight, portrait = CW / CH < 1.2;
    const s = Math.min(CW * (portrait ? 0.94 : 0.8) / w, CH * (portrait ? 0.62 : 0.78) / h), fw = Math.round(w * s), fh = Math.round(h * s);
    const fx = Math.round((CW - fw) / 2), fy = Math.round((CH - fh) / 2 - (portrait ? CH * 0.03 : 0));
    const k = Math.max(0, Math.min(1, (t - PANEL_AT[i]) / (PANEL_DUR[i] + XFADE))), ease = k * k * (3 - 2 * k);
    const zoom = 1 + 0.07 * ease, dir = i % 2 ? -1 : 1, driftX = dir * 0.025 * ease * fw, driftY = -0.015 * ease * fh;
    g.globalAlpha = alpha;
    g.fillStyle = '#000'; g.fillRect(fx + 6, fy + 6, fw, fh);                                  // drop shadow
    g.save(); g.beginPath(); g.rect(fx, fy, fw, fh); g.clip();
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(im, fx + fw / 2 - fw * zoom / 2 + driftX, fy + fh / 2 - fh * zoom / 2 + driftY, fw * zoom, fh * zoom);
    g.restore();
    g.strokeStyle = '#1a140f'; g.lineWidth = 4; g.strokeRect(fx - 2, fy - 2, fw + 4, fh + 4);  // the comic's ink border
    g.strokeStyle = '#d8c8a4'; g.lineWidth = 2; g.strokeRect(fx - 5, fy - 5, fw + 10, fh + 10); // and a parchment edge round it
    g.globalAlpha = 1;
  };
  for (let i = 0; i < 9; i++) {
    const a0 = PANEL_AT[i], a1 = PANEL_AT[i + 1];
    if (t < a0 - XFADE || t > a1 + XFADE) continue;
    const fin = Math.min(1, (t - (a0 - XFADE)) / XFADE), fout = i === 8 ? Math.max(0, 1 - (t - a1) / 0.6) : 1;
    drawPanel(i, Math.min(fin, fout));
  }
  const capEl = $('cutCaption'); if (capEl.dataset.text) { capEl.dataset.text = ''; capEl.textContent = ''; capEl.classList.remove('show'); }
  $('cutTitle').classList.toggle('show', t > TITLE_AT + 0.4 && t < CUT_END - 0.4);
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
  const bus = cut.bus; cut.bus = null; setTimeout(() => bus && bus.disconnect(), 400);
  $('cutLayer').hidden = true; $('cutCaption').textContent = ''; $('cutCaption').dataset.text = ''; $('cutTitle').classList.remove('show');
  showTitle();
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
  const A = ACT_TONES, P = PANEL_AT; // scored to the comic's panels
  // Panels 1-2, the street: a slow, low statement of the rhyme over a drone; the kick lands, then the broom
  INST.pad(at(P[0]), [45, 52], P[1] - P[0], V * 0.3); INST.pad(at(P[1]), [50, 57], P[2] - P[1], V * 0.3);
  INST.bass(at(P[0]), 33, P[1] - P[0] - 0.1, V * 1.6); INST.bass(at(P[1]), 38, P[2] - P[1] - 0.1, V * 1.6);
  tune(P[0] + 0.3, 0.3, [['G3', 2], ['G3', 1], ['E3', 2], ['A3', 1], ['G3', 3], ['E3', 3]], 0, V * 0.8);
  INST.kick(at(P[0] + 1.2), V * 5); INST.snare(at(P[0] + 1.2), V * 2.5); INST.crash(at(P[0] + 1.2), V * 0.8);   // the kick
  sweep(P[1] + 1.0, 0.35, 600, 3000, V * 2.2); INST.snare(at(P[1] + 1.2), V * 2.2);                              // the broom
  tune(P[1] + 1.8, 0.13, [['E4', 1], ['D4', 1], ['C4', 1], ['B3', 1], ['A3', 1], ['G#3', 1]], 0, V * 0.8);       // scurrying away
  // Panels 3-4, the sewer: a cold drone, a heartbeat, drips; a deep hit as the great rat speaks
  INST.pad(at(P[2]), [45, 52, 57], P[4] - P[2], V * 0.32); INST.bass(at(P[2]), 33, P[4] - P[2] - 0.1, V * 1.2);
  sweep(P[2] - 0.2, 0.5, 3000, 800, V * 1.6);                                                                      // down into the dark
  for (let b = P[2] + 0.4; b < P[4] - 0.2; b += 1.2) { INST.kick(at(b), V * 2.6); INST.kick(at(b + 0.28), V * 1.8); }
  ['A5', 'E6', 'C6', 'G5', 'D6'].forEach((n, i) => INST.arp(at(P[2] + 0.7 + i * 1.3), N(n), V * 0.7));
  INST.bass(at(P[3] + 0.2), 28, 1.6, V * 2.4); INST.crash(at(P[3] + 0.2), V * 0.7);
  // Panels 5-8, the plan and the gathering of the sickness: the chords climb, the bass quickens, a riser to the last panel
  const climb = [[P[4], 'Am'], [P[5], 'F'], [P[6], 'Am'], [P[7], 'G'], [P[7] + (P[8] - P[7]) / 2, 'E']];
  climb.forEach(([s0, c], i, arr) => {
    const end = i + 1 < arr.length ? arr[i + 1][0] : P[8];
    INST.pad(at(s0), A[c], end - s0, V * (0.25 + i * 0.05));
    const step = lerp(0.3, 0.13, (s0 - P[4]) / (P[8] - P[4]));
    for (let b = s0; b < end - 0.01; b += step) INST.bass(at(b), ACT_ROOT[c], step * 0.9, V * (1.4 + i * 0.2));
  });
  tune(P[5] + 0.3, 0.22, [['G4', 2], ['G4', 1], ['E4', 2], ['A4', 1], ['G4', 3], ['E4', 3]], 0, V * 0.9);
  sweep(P[6], P[8] - P[6], 300, 6000, V * 1.8);
  // Panel 9, the rats pour into the streets: a big hit and a scream
  INST.kick(at(P[8]), V * 5); INST.crash(at(P[8]), V * 1.8); INST.pad(at(P[8]), [45, 57, 60, 64, 69], 1.6, V * 0.5); INST.bass(at(P[8]), 33, 1.5, V * 2.4);
  for (let b = P[8] + 0.6; b < P[9] - 0.2; b += 0.3) INST.bass(at(b), 33 + ((b * 10 | 0) % 2 ? 12 : 0), 0.27, V * 1.6);
  if (CONFIG.realisticSounds) playBank('screamM', { vol: 0.3, at: P[8] + 0.35 - (actx.currentTime - T0) });
  // Scene 4, the title: the rhyme at full gallop with drums, ending on a big A-minor chord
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
