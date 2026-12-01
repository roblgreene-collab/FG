// Plague Rat: the Plague Doctor, boss of the last district (B1-B8 in DESIGN.md).
'use strict';

// ---------------------------------------------------------------------------
// He is kept in game.hunters with boss: true, so the number over his head, the
// edge arrows, the minimap marker, the feast and the "every hunter eaten" win
// rule all work for him too. Only his behaviour and his look are his own.
//   B2 cure:      infected townsfolk close to him slowly turn healthy again.
//   B3 pomanders: herb-smoke balls thrown at the swarm, with a shadow that grows where they will land.
//   B4 breath:    after each throw he stops to catch his breath. Only then (or while knocked down) can he be bitten.
//   B5 bites:     three bites kill him. Each costs rats, staggers him and makes him faster and quicker to throw.
//   B6 bell:      after each of the first two bites he rings for another hunter.
//   B7 bar:       his health bar sits at the top of the play area.
// ---------------------------------------------------------------------------
const DOCTOR_FRAMES = [ // B1: wide hat, beaked mask with red glass eyes, long dark cloak (about 1.6x a townsperson)
  ['.....kkkkk......', '.....khhhk......', '.....khhhk......', '.....rrrrr......', '.kkkkkkkkkkkk...', '....wwwwwW......', '...wwGgwwWW.....', '...wwwwwWqq.....',
    '...WwwwwWqqqqqq.', '....WwwWQQQQQQq.', '....ccWQQQc.....', '...cccccccCC....', '..ccccccccCCl...', '..cccccccCCCl...', '..ccccccCCCC....', '..cccccCCCCC....',
    '..ccccCCCCCC....', '.cccccCCCCCCC...', '.ccccCCCCCCCC...', '...bb....bb.....', '...ff....ff.....'],
  ['.....kkkkk......', '.....khhhk......', '.....khhhk......', '.....rrrrr......', '.kkkkkkkkkkkk...', '....wwwwwW......', '...wwGgwwWW.....', '...wwwwwWqq.....',
    '...WwwwwWqqqqqq.', '....WwwWQQQQQQq.', '....ccWQQQc.....', '...cccccccCC....', '..ccccccccCCl...', '..cccccccCCCl...', '..ccccccCCCC....', '..cccccCCCCC....',
    '..ccccCCCCCC....', '.cccccCCCCCCC...', '.ccccCCCCCCCC...', '..bb......bb....', '..ff......ff....'],
];
const DOCTOR_PAL = { q: '#d6cbb0', Q: '#7f7560', k: '#1a1614', h: '#2e2824', r: '#6a1c18', w: '#e8dfc8', W: '#b3a88f', G: '#d0302a', g: '#ff9a7a', c: '#2c2826', C: '#1d1a19', l: '#4a3a2a', b: '#141210', f: '#0c0a09' };
const DOCTOR_GUARD = '#cfc6b0'; // B4: pale outline while he can't be bitten
const doctorSprites = {};
function doctorSprite(col, frame) {
  const k = col + frame;
  return doctorSprites[k] || (doctorSprites[k] = spriteFrom(DOCTOR_FRAMES[frame], DOCTOR_PAL, col));
}
// B4: red while the swarm is too small (he hunts it, H5), flashing cyan while he can be bitten, pale otherwise.
const bossOpen = h => (h.breath > 0 || h.stun > 0) && !(h.stagger > 0);
const bossCol = h => h.danger ? HUNTER_DANGER : bossOpen(h) ? (Math.floor(game.time * 8) % 2 ? HUNTER_PREY : '#ffffff')
  : hunterWarning(h) && Math.floor(game.time * 6) % 2 === 0 ? HUNTER_DANGER : DOCTOR_GUARD; // H9: flashes red when the swarm is only just big enough
const bossBites = h => CONFIG.bossBites - h.hp;
const bossSpeed = h => CONFIG.bossSpeed + bossBites(h) * CONFIG.bossSpeedPerBite;
const bossThrowEvery = h => CONFIG.bossThrowEvery - bossBites(h) * CONFIG.bossThrowEveryPerBite;

function newBoss(x, y) {
  return { boss: true, x, y, number: CONFIG.bossNumber, hp: CONFIG.bossBites, alive: true, mode: 'cure', danger: true, dx: 0, dy: 0, t: 0, frame: 0, anim: 0, flip: false,
    cd: CONFIG.bossThrowEvery, breath: 0, stagger: 0, stun: 0, cureT: 0, goal: null, goalT: 0, flow: null, seen: false };
}

// Walk along the streets toward a tile (B2: the biggest crowd of sick people).
function bossFlowTo(b, tx, ty) {
  const n = MAP_W * MAP_H;
  if (!b.flow) { b.flow = new Int16Array(n); b.flowQ = new Int32Array(n); }
  const d = b.flow, q = b.flowQ; d.fill(-1);
  const s = ty * MAP_W + tx; let qh = 0, qt = 0; q[qt++] = s; d[s] = 0;
  while (qh < qt) {
    const i = q[qh++], x = i % MAP_W, y = (i / MAP_W) | 0;
    for (const [dx, dy] of DIRS4) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      const j = ny * MAP_W + nx;
      if (d[j] !== -1 || tileSolidIdx(j)) continue;
      d[j] = d[i] + 1; q[qt++] = j;
    }
  }
}
// One step down (toward) or up (away from) a distance field, like a hunter (H4, H6).
function bossStep(b, field, toward, speed, dt, near) {
  const sp = speed * slowAt(b.x, b.y) * dt;
  let tx = b.x, ty = b.y;
  if (near) { tx = near.x; ty = near.y; }
  else {
    const cx = (b.x / TILE) | 0, cy = (b.y / TILE) | 0, here = field[cy * MAP_W + cx];
    let best = null, bestD = here;
    for (const [dx, dy] of DIRS4) {
      const v = field[(cy + dy) * MAP_W + cx + dx];
      if (v < 0) continue;
      if (toward ? (v < bestD || bestD < 0) : v > bestD) { bestD = v; best = [cx + dx, cy + dy]; }
    }
    if (best) { tx = best[0] * TILE + 8; ty = best[1] * TILE + 8; }
  }
  const ddx = tx - b.x, ddy = ty - b.y, dd = Math.hypot(ddx, ddy);
  if (dd > 0.5) moveWithSlide(b, ddx / dd * Math.min(sp, dd), ddy / dd * Math.min(sp, dd), 4, 3, true);
}
// B2: the infected townsperson with the most other infected around them.
function pickCureGoal(G) {
  const sick = G.citizens.filter(c => c.infected && !c.super && !c.gone);
  if (!sick.length) return null;
  let best = null, bestN = -1;
  const step = Math.max(1, Math.floor(sick.length / 50));
  for (let i = 0; i < sick.length; i += step) {
    const c = sick[i]; let n = 0;
    for (const o of sick) if (Math.abs(o.x - c.x) < 48 && Math.abs(o.y - c.y) < 48) n++;
    if (n > bestN) { bestN = n; best = c; }
  }
  return best;
}

// Returns true when the hunters' loop must stop (the swarm was caught, or the feast began).
function updateBoss(b, dt) {
  const G = game, L = G.rats[0], n = G.rats.length;
  b.danger = n < b.number;
  const dK = Math.hypot(L.x - b.x, L.y - (b.y - 4));
  const onScreen = b.x > G.cam.x - 8 && b.x < G.cam.x + view.w + 8 && b.y > G.cam.y - 8 && b.y < G.cam.y + view.h + 8;
  b.onScreen = onScreen; if (onScreen) G.bossSeenAt = G.time; // A14: his theme plays while he's in view
  if (onScreen && !b.seen) { b.seen = true; ringBell(b); sfx.laugh(); banner('The Plague Doctor', 'Bite him only while he catches his breath', 'hunt'); }
  const touching = () => G.rats.some(r => Math.hypot(r.x - b.x, r.y - (b.y - 5)) < CONFIG.bossBiteRadius); // he is a big target

  if (b.stagger > 0) { // B5: reeling from a bite, pushed back, can't be bitten again yet
    b.stagger -= dt;
    moveWithSlide(b, b.kx * dt, b.ky * dt, 4, 3, false); b.kx *= 0.9; b.ky *= 0.9;
    return false;
  }
  if (b.stun > 0) { // R16: knocked down by the swarm bursting from a sewer. Open to a bite (B4).
    b.stun -= dt;
    if (!b.danger && touching()) return biteBoss(b);
    return false;
  }
  if (b.breath > 0) { // B4: catching his breath after a throw: stands still, open to a bite, can't catch anyone
    b.breath -= dt;
    b.pantT = (b.pantT || 0) - dt; if (b.pantT <= 0 && b.breath > 0.3) { b.pantT = 0.7; if (onScreen) sfx.pant(); } // A15
    if (Math.random() < dt * 6) G.particles.push({ x: b.x + (b.flip ? -7 : 7), y: b.y - 13, vx: (b.flip ? -6 : 6), vy: -4, life: 0.6, max: 0.6, col: '#d8d2c4', size: 1 });
    if (!b.danger && touching()) return biteBoss(b);
    if (b.breath <= 0) b.cd = bossThrowEvery(b);
    return false;
  }

  b.cd -= dt;
  const inRange = onScreen && dK < CONFIG.bossThrowRange;
  if (inRange && !b.engaged) { b.engaged = true; b.cd = Math.min(b.cd, CONFIG.bossReady); } // B3: he readies a pomander as soon as the swarm comes near
  else if (!inRange) b.engaged = false;
  // B3: throw a pomander at the swarm when it is near enough, but never point blank
  if (onScreen && b.cd <= 0 && dK < CONFIG.bossThrowRange && dK > CONFIG.bossThrowMin) { throwPomander(b, L); return false; }

  const ox = b.x, oy = b.y;
  if (b.grace > 0) b.grace -= dt;
  if (b.grace > 0 && onScreen) { // B5: just bitten, he backs off for a moment, so a swarm the bite left too small isn't caught on the spot
    b.mode = 'away';
    bossStep(b, G.flow, false, bossSpeed(b), dt, null);
  } else if (b.danger && onScreen) { // H4 + H5: a small swarm in sight is hunted
    if (b.mode !== 'chase') { sfx.alert(); G.texts.push({ x: b.x - 1, y: b.y - 34, text: '!', col: HUNTER_DANGER, life: 0.9 }); }
    b.mode = 'chase';
    bossStep(b, G.flow, true, bossSpeed(b), dt, dK < 24 ? { x: L.x, y: L.y } : null);
  } else if (!b.danger && onScreen && dK < CONFIG.bossKeepAway) { // a big swarm: he keeps his distance
    b.mode = 'away';
    bossStep(b, G.flow, false, bossSpeed(b) * CONFIG.bossAwayMult, dt, null);
  } else { // B2: off to the biggest crowd of the sick
    b.mode = 'cure';
    b.goalT -= dt;
    if (b.goalT <= 0 || !b.goal || !b.goal.infected) {
      b.goal = pickCureGoal(G); b.goalT = 2;
      if (b.goal) bossFlowTo(b, (b.goal.x / TILE) | 0, (b.goal.y / TILE) | 0);
    }
    if (b.goal) {
      const dg = Math.hypot(b.goal.x - b.x, b.goal.y - b.y);
      if (dg > 6) bossStep(b, b.flow, true, CONFIG.bossWalkSpeed, dt, dg < 20 ? b.goal : null);
    }
  }
  const mvx = b.x - ox, mvy = b.y - oy;
  if (Math.abs(mvx) > 0.01) b.flip = mvx < 0;
  else if (Math.abs(L.x - b.x) > 4 && onScreen) b.flip = L.x < b.x; // he watches the swarm
  if (Math.hypot(mvx, mvy) > 0.01) { b.anim += dt; if (b.anim > 0.2) { b.anim = 0; b.frame ^= 1; if (b.frame === 0 && onScreen) sfx.cane(); } } // A15: his cane taps the cobbles

  // B2: everyone sick within his reach slowly gets better; stepping away keeps what they had
  b.patient = false;
  for (const c of G.citizens) {
    if (!c.infected || c.super || c.gone || Math.hypot(c.x - b.x, c.y - b.y) > CONFIG.cureRadius) continue;
    b.patient = true; c.cure = (c.cure || 0) + dt;
    if (Math.random() < dt * 5) G.particles.push({ x: c.x + Math.random() * 8 - 4, y: c.y - 6 - Math.random() * 6, vx: 0, vy: -10, life: 0.6, max: 0.6, col: pick(Math.random, ['#f4f0e0', '#9be0a0', '#d8f0c0']), size: 1 });
    if (c.cure >= CONFIG.cureTime) cureCitizen(c);
  }

  // H5: caught when he touches the lead rat while the swarm is smaller than his number
  if (b.danger && !(b.grace > 0) && dK < CONFIG.hunterCatchRadius + 2) { sfx.laugh(); G.caughtBy = b; endGame(false, 'caught'); return true; }
  return false;
}

function cureCitizen(c) {
  const G = game;
  c.infected = false; c.cure = 0; G.infected = Math.max(0, G.infected - 1); G.cured = (G.cured || 0) + 1;
  for (let i = 0; i < 10; i++) { const a = Math.random() * Math.PI * 2; G.particles.push({ x: c.x, y: c.y - 6, vx: Math.cos(a) * 16, vy: Math.sin(a) * 12 - 6, life: 0.6, max: 0.6, col: pick(Math.random, ['#f4f0e0', '#9be0a0']), size: 1 }); }
  G.texts.push({ x: c.x - 5, y: c.y - 18, text: 'CURED', col: '#9be0a0', life: 0.9 });
  const b = G.hunters.find(h => h.boss); if (b && b.onScreen && G.time - (G.lastCureSfx || -9) > 0.4) { G.lastCureSfx = G.time; sfx.cure(); } // A15
}

function ringBell(b) {
  if (b.onScreen) sfx.bell();
  for (let i = 0; i < 3; i++) game.texts.push({ x: b.x - 6 + i * 6, y: b.y - 36 - i * 2, text: '!', col: '#ffd75a', life: 0.8 + i * 0.1 });
}

// B5: a bite. The third one kills him (H7 feast); the first two stagger him and bring a new hunter (B6).
function biteBoss(b) {
  const G = game;
  b.hp--; b.breath = 0; b.stun = 0;
  for (let i = 0; i < CONFIG.bossBiteCost && G.rats.length > 1; i++) { // he lashes out with his cane as they bite
    const dead = G.rats.pop();
    for (let k = 0; k < 5; k++) G.particles.push({ x: dead.x, y: dead.y, vx: (Math.random() - .5) * 26, vy: -10 - Math.random() * 14, life: 0.6, max: 0.6, col: pick(Math.random, ['#a8322c', '#7a1e1a', '#8b8173']), size: 1 });
  }
  if (b.hp <= 0) { killHunter(b); return true; }
  const L = G.rats[0], ax = b.x - L.x, ay = b.y - L.y, ad = Math.hypot(ax, ay) || 1;
  b.stagger = CONFIG.bossStaggerTime; b.grace = CONFIG.bossGrace; b.kx = ax / ad * 90; b.ky = ay / ad * 90;
  b.cd = bossThrowEvery(b) * 0.6; b.number = CONFIG.bossNumber;
  jolt(5, 0.45, [60, 30, 60]); sfx.drHurt(); // A15
  G.texts.push({ x: b.x - 5, y: b.y - 34, text: '-' + CONFIG.bossBiteCost, col: '#d04a32', life: 1 });
  const num = CONFIG.bossSummons[bossBites(b) - 1];
  if (num) { summonHunter(num); ringBell(b); }
  banner(`Bite ${bossBites(b)} of ${CONFIG.bossBites}!`, num ? `He rings for hunter ${num}` : 'He staggers', 'hunt');
  G.decayTimer = 0;
  return false;
}

// B6: a new hunter arrives from the edge of town, well away from the swarm.
function summonHunter(number) {
  const G = game, L = G.rats[0];
  for (let tries = 0; tries < 3000; tries++) {
    const tx = 1 + (Math.random() * (MAP_W - 2) | 0), ty = 1 + (Math.random() * (MAP_H - 2) | 0);
    if (at(tx, ty) !== T.STREET || bridges.has(ty * MAP_W + tx)) continue;
    const x = tx * TILE + 8, y = ty * TILE + 8;
    if (Math.hypot(x - L.x, y - L.y) < TILE * (tries < 2000 ? 18 : 10)) continue;
    G.hunters.push({ x, y, number, alive: true, mode: 'wander', danger: true, dx: 0, dy: 0, t: 0, frame: 0, anim: 0, flip: false, summoned: true });
    return;
  }
}

// B3: pomanders. They fly for a moment, then burst into a cloud of herb smoke that kills rats one at a time.
function throwPomander(b, L) {
  const G = game;
  const lead = G.trail[Math.min(G.trail.length - 1, 8)], vx = L.x - lead.x, vy = L.y - lead.y; // aim a little ahead of the King
  let tx = L.x + vx * 0.5, ty = L.y + vy * 0.5;
  if (solidAt(tx, ty)) { tx = L.x; ty = L.y; }
  (G.pomanders = G.pomanders || []).push({ sx: b.x + (L.x < b.x ? -6 : 6), sy: b.y - 14, tx, ty, t: 0 });
  b.breath = CONFIG.bossBreathTime; b.flip = L.x < b.x; b.mode = 'throw'; b.pantT = CONFIG.pomanderFlight * 0.6;
  sfx.toss();
}
function updatePomanders(dt) {
  const G = game;
  if (G.pomanders) {
    for (const p of G.pomanders) {
      p.t += dt;
      if (p.t >= CONFIG.pomanderFlight) {
        p.done = true;
        (G.clouds = G.clouds || []).push({ x: p.tx, y: p.ty, t: 0, cd: 0 });
        for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, s = 10 + Math.random() * 20; G.particles.push({ x: p.tx, y: p.ty, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6, life: 0.6, max: 0.6, col: pick(Math.random, ['#9aa86a', '#c8cfa0', '#6e7a48']), size: 1 + (Math.random() < .4) }); }
        sfx.puff();
      }
    }
    G.pomanders = G.pomanders.filter(p => !p.done);
  }
  if (G.clouds) {
    const R = CONFIG.cloudRadius;
    for (const c of G.clouds) {
      c.t += dt; c.cd -= dt;
      if (c.cd > 0 || c.t > CONFIG.cloudTime) continue;
      for (let i = G.rats.length - 1; i >= 0; i--) { // R17-style: one rat at a time, never all at once
        const r = G.rats[i];
        if (Math.hypot(r.x - c.x, (r.y - c.y) * 1.3) < R) { hurtRat(i, ['#9aa86a', '#6e7a48', '#2a2420'], 'smoke'); c.cd = CONFIG.hazardBite; break; }
      }
    }
    G.clouds = G.clouds.filter(c => c.t < CONFIG.cloudTime + 0.6);
  }
}

// A14: the boss theme plays while he is on screen and for a few seconds after, so it doesn't flicker.
function bossMusicWanted() {
  const G = game; if (state !== 'playing' || !G || G.intro) return false;
  const b = G.hunters.find(h => h.boss && h.alive && !h.dying);
  return !!b && G.bossSeenAt !== undefined && G.time - G.bossSeenAt < CONFIG.bossMusicLinger;
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------
function drawBossAura(G, ox, oy) { // B2: a faint ring shows how far his cure reaches
  const b = G.hunters.find(h => h.boss && h.alive && !h.dying);
  if (!b) return;
  const R = CONFIG.cureRadius, cx = b.x + ox, cy = b.y + oy;
  ctx.fillStyle = b.patient ? 'rgba(170,230,170,.5)' : 'rgba(220,215,190,.22)';
  for (let a = 0; a < 40; a++) { const t = a / 40 * Math.PI * 2 + G.time * 0.6; if (a % 2) continue; ctx.fillRect(Math.round(cx + Math.cos(t) * R), Math.round(cy + Math.sin(t) * R * 0.6), 1, 1); }
}
function drawPomanders(G, ox, oy) {
  for (const p of G.pomanders || []) { // B3: the landing shadow grows, then the ball arcs in
    const k = Math.min(1, p.t / CONFIG.pomanderFlight), R = CONFIG.cloudRadius;
    const x = p.tx + ox, y = p.ty + oy;
    ctx.globalAlpha = 0.2 + 0.4 * k; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y), R * (0.3 + 0.7 * k), R * (0.3 + 0.7 * k) / 1.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.9; ctx.fillStyle = Math.floor(G.time * 10) % 2 ? '#f4ec9a' : '#ffffff'; // pale yellow and white: stands out from the rats' red eyes
    for (let a = 0; a < 40; a++) { const t = a / 40 * Math.PI * 2; ctx.fillRect(Math.round(x + Math.cos(t) * R), Math.round(y + Math.sin(t) * R / 1.3), 1, 1); }
    ctx.globalAlpha = 1;
    const bx = p.sx + (p.tx - p.sx) * k, by = p.sy + (p.ty - p.sy) * k - Math.sin(k * Math.PI) * 26;
    ctx.fillStyle = '#3a3020'; ctx.fillRect(Math.round(bx - 1 + ox), Math.round(by - 1 + oy), 3, 3);
    ctx.fillStyle = '#b8a060'; ctx.fillRect(Math.round(bx + ox), Math.round(by - 1 + oy), 1, 1);
    if (Math.random() < 0.5) G.particles.push({ x: bx, y: by, vx: 0, vy: -4, life: 0.4, max: 0.4, col: '#9aa86a', size: 1 });
  }
}
function drawClouds(G, ox, oy) { // B3: herb smoke, drawn over the swarm
  const R = CONFIG.cloudRadius;
  for (const c of G.clouds || []) {
    const fade = c.t < 0.2 ? c.t / 0.2 : c.t > CONFIG.cloudTime ? Math.max(0, 1 - (c.t - CONFIG.cloudTime) / 0.6) : 1;
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + c.t * 0.5, d = i ? R * 0.55 : 0, px = c.x + Math.cos(a) * d + ox, py = c.y + Math.sin(a) * d * 0.7 + oy;
      ctx.globalAlpha = 0.33 * fade; disc(ctx, Math.round(px), Math.round(py - 2), Math.round(R * 0.5 + Math.sin(c.t * 2 + i) * 1.5), i % 2 ? '#8e9a62' : '#b4bc8c');
    }
  }
  ctx.globalAlpha = 1;
}
function drawBoss(h, ox, oy) {
  let shake = 0;
  if (h.dying) {
    const k = game.feast.t / CONFIG.feastTime;
    if (k >= FEAST.gather * 0.6) return;
    shake = Math.round(Math.sin(game.feast.t * 60) * 1.5);
  }
  if (h.stagger > 0) shake = Math.round(Math.sin(game.time * 50) * 2);
  const s = doctorSprite(bossCol(h), h.frame), W = s.width, H = s.height;
  if (h.stun > 0 && !h.dying) { // R16: knocked flat by the sewer burst
    const cx = Math.round(h.x + ox), cy = Math.round(h.y - 4 + oy);
    ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.fillRect(cx - H / 2, cy + W / 2 - 1, H, 2);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-Math.PI / 2); ctx.drawImage(s, -W / 2, -H / 2); ctx.restore();
    for (let k = 0; k < 3; k++) { const a = game.time * 5 + k * 2.1; ctx.fillStyle = k % 2 ? '#ffd75a' : '#fff2b0'; ctx.fillRect(Math.round(cx - 9 + Math.cos(a) * 6), Math.round(cy - 8 + Math.sin(a) * 2), 1 + (k === 0), 1 + (k === 0)); }
    return;
  }
  const bob = h.breath > 0 ? Math.round(Math.sin(game.time * 10) * 0.6 + 0.4) : 0; // B4: shoulders heave
  const x = Math.round(h.x - W / 2 + ox) + shake, y = Math.round(h.y - H + 2 + oy) + bob;
  ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.fillRect(x + 3, y + H - 2 - bob, W - 6, 2);
  // the cane, in his forward hand, down to the cobbles
  const side = h.flip ? -1 : 1, hx = h.flip ? x + W - 1 - 13 : x + 13, hy = y + 13;
  ctx.fillStyle = '#5a3d26'; for (let k = 0; k < 8; k++) ctx.fillRect(hx + side * Math.floor(k / 4), hy + k, 1, 1);
  ctx.fillStyle = '#c9b48a'; ctx.fillRect(hx - (h.flip ? 1 : 0), hy - 1, 2, 1);
  if (h.flip) { ctx.save(); ctx.scale(-1, 1); ctx.drawImage(s, -x - W, y); ctx.restore(); }
  else ctx.drawImage(s, x, y);
}
// B7: his name and three bite segments at the top of the play area.
function drawBossBar(G) {
  const b = G.hunters.find(h => h.boss);
  if (!b || (!b.alive && !b.dying) || G.intro || G.card) return;
  const name = 'THE PLAGUE DOCTOR', segW = 18, gap = 2, N = CONFIG.bossBites, bw = N * segW + (N - 1) * gap;
  const tw = name.length * 4 - 1, x0 = Math.round(view.w / 2 - bw / 2), y0 = 11;
  ctx.fillStyle = 'rgba(12,10,8,.7)'; ctx.fillRect(Math.min(x0, Math.round(view.w / 2 - tw / 2)) - 3, 2, Math.max(bw, tw) + 6, 16);
  pixText(ctx, name, Math.round(view.w / 2 - tw / 2), 4, bossOpen(b) && !b.danger ? bossCol(b) : '#e9dcbc');
  for (let i = 0; i < N; i++) {
    const x = x0 + i * (segW + gap), full = i < b.hp;
    ctx.fillStyle = '#2a2420'; ctx.fillRect(x, y0, segW, 4);
    if (full) { ctx.fillStyle = '#a8322c'; ctx.fillRect(x, y0, segW, 4); ctx.fillStyle = '#e0482c'; ctx.fillRect(x, y0, segW, 1); }
  }
}
