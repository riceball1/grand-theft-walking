// All drawing. World units: 1 metre of road is 70 units, and a walker is about 235 units tall.
const M = 70;
const C = {
  ink: '#241f4a', white: '#fffaf0', sun: '#ffd23f', red: '#d8392b', track: '#cf4a30', kerb: '#f6e3c5',
  blazer: '#1f4e79', skin: ['#f2c29b', '#8d5534', '#c98a5b', '#5b3422', '#e3a876'],
};
// Sky and light move from midday through dusk to night as the race goes on.
const SKIES = [
  { at: 0, top: '#ffc933', low: '#ffe9a8', far: '#f3a95f', wash: [36, 31, 74, 0] },
  { at: 175, top: '#ffb13d', low: '#ffe0a3', far: '#ee9160', wash: [216, 57, 43, 0.03] },
  { at: 300, top: '#e8553f', low: '#ffb26b', far: '#a93f58', wash: [90, 20, 80, 0.13] },
  { at: 400, top: '#1f1b4d', low: '#6b3a78', far: '#382a66', wash: [20, 14, 74, 0.3] },
];
const HATS = {
  bucket: { h: 26, name: 'bucket hat' }, beret: { h: 20, name: 'beret' }, party: { h: 40, name: 'party hat' },
  cowboy: { h: 28, name: 'cowboy hat' }, chef: { h: 40, name: "chef's hat" }, cone: { h: 44, name: 'traffic cone' },
  beanie: { h: 27, name: 'propeller cap' }, topper: { h: 42, name: 'top hat' }, viking: { h: 27, name: 'Viking helmet' },
  pineapple: { h: 46, name: 'pineapple' }, crown: { h: 28, name: 'crown' },
};
const SHOPS = [
  ['Sole Traders', '#e4573d', '#fff0cf'], ['Loafers Bakery', '#2a9d8f', '#fff0cf'], ['Pacemaker Clocks', '#f6e3c5', '#241f4a'],
  ['Stroll & Butter', '#f08a4b', '#241f4a'], ['Heel & Toe', '#7a2e4d', '#ffd23f'], ['Walk-in Wardrobes', '#4b6cb7', '#fffaf0'],
  ['Strut Cuts', '#f4b0a0', '#7a2e4d'], ['Amble Books', '#1f6f63', '#ffd23f'], ['No Running Water', '#fffaf0', '#1f4e79'],
];
const mixCache = {};
function mix(a, b, t) {
  const k = a + b + (t = Math.round(t * 50) / 50);
  if (mixCache[k]) return mixCache[k];
  const n = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = n(a), y = n(b);
  return mixCache[k] = '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const dark = (col, t = 0.25) => mix(col, C.ink, t);
const rnd = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

const Art = {
  c: null, W: 640, H: 1200, S: 1, base: 900,

  begin(canvas, shake) {
    const r = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight;
    if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); }
    this.c = canvas.getContext('2d');
    this.S = Math.min(w / 640, h / 900);
    this.W = w / this.S; this.H = h / this.S;
    this.base = this.H - Math.max(215, Math.min(330, this.H * 0.25)); // the player's feet
    const s = this.S * r;
    this.c.setTransform(s, 0, 0, s, (Math.random() - 0.5) * shake * 40, (Math.random() - 0.5) * shake * 40);
    this.c.lineCap = this.c.lineJoin = 'round';
  },
  at(x, y, f, sx = 1, sy = sx, rot = 0) { const c = this.c; c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (sx !== 1 || sy !== 1) c.scale(sx, sy); f(); c.restore(); },
  path(d) {
    if (this.cache.size > 400) this.cache.clear(); // moving shapes make new paths every frame
    let p = this.cache.get(d); if (!p) this.cache.set(d, p = new Path2D(d)); return p;
  },
  cache: new Map(),
  fill(col, d) { this.c.fillStyle = col; this.c.fill(this.path(d)); },
  line(col, w, d) { this.c.strokeStyle = col; this.c.lineWidth = w; this.c.stroke(this.path(d)); },
  poly(col, pts) { const c = this.c; c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.closePath(); c.fill(); },
  limb(col, w, pts) { const c = this.c; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.stroke(); },
  rect(col, x, y, w, h) { this.c.fillStyle = col; this.c.fillRect(x, y, w, h); },
  round(col, x, y, w, h, r) { this.c.fillStyle = col; this.c.beginPath(); this.c.roundRect(x, y, w, h, r); this.c.fill(); },
  ell(col, x, y, rx, ry = rx, rot = 0) { this.c.fillStyle = col; this.c.beginPath(); this.c.ellipse(x, y, rx, ry, rot, 0, 7); this.c.fill(); },
  ring(col, w, x, y, r) { this.c.strokeStyle = col; this.c.lineWidth = w; this.c.beginPath(); this.c.arc(x, y, r, 0, 7); this.c.stroke(); },
  text(s, x, y, size, col, o = {}) {
    const c = this.c;
    c.font = o.body ? `700 ${size}px Rubik,system-ui,sans-serif` : `${size}px Shrikhand,Georgia,serif`;
    c.textAlign = o.align || 'center'; c.textBaseline = 'middle';
    if (o.edge) { c.strokeStyle = o.edge; c.lineWidth = size * 0.22; c.strokeText(s, x, y, o.max); }
    c.fillStyle = col; c.fillText(s, x, y, o.max);
  },

  // --- the street. cam is the road position, in units, at the left of the screen.
  street(cam, t, beat, calm) {
    const c = this.c, W = this.W, d = cam / M, kerb = this.base - 92;
    let i = 0; while (i < SKIES.length - 2 && d > SKIES[i + 1].at) i++;
    const a = SKIES[i], b = SKIES[i + 1], u = Math.max(0, Math.min(1, (d - a.at) / (b.at - a.at)));
    const g = c.createLinearGradient(0, 0, 0, kerb);
    g.addColorStop(0, mix(a.top, b.top, u)); g.addColorStop(0.85, mix(a.low, b.low, u));
    c.fillStyle = g; c.fillRect(-30, -30, W + 60, this.H + 60);
    this.night = Math.max(0, Math.min(1, (d - 330) / 60));
    // sun sinks, moon rises
    const sunY = kerb * (0.2 + 0.0021 * Math.max(0, d));
    if (d < 400) { this.ell(mix(a.low, b.low, u), W * 0.74, sunY, 104); this.ell('#fff6d8', W * 0.74, sunY, 82); }
    if (this.night > 0) {
      c.globalAlpha = this.night;
      for (let s = 0; s < 34; s++) this.ell('#fff6d8', rnd(s) * W, rnd(s + 50) * kerb * 0.6, 1.4 + rnd(s + 9) * 1.8);
      const my = kerb * (0.55 - 0.34 * this.night); this.ell('#fff1c4', W * 0.74, my, 50); this.ell('#ecd9a4', W * 0.74 - 14, my - 12, 11); this.ell('#ecd9a4', W * 0.74 + 16, my + 14, 8);
      c.globalAlpha = 1;
    }
    this.lit = this.night;
    const far = mix(a.far, b.far, u);
    this.skyline(cam * 0.12, mix(far, mix(a.low, b.low, u), 0.45), 118, kerb, 250, 7);
    this.skyline(cam * 0.3, far, 150, kerb, 175, 3);
    this.rows(cam, kerb, t, beat, calm);
    // pavement, kerb, track
    this.rect('#e9cfa6', -30, kerb - 34, W + 60, 40);
    this.rect(C.kerb, -30, kerb, W + 60, 12); this.rect('#a83723', -30, kerb + 12, W + 60, 9);
    this.rect(C.track, -30, kerb + 21, W + 60, this.H);
    for (const [y, w] of [[44, 4], [128, 6]]) this.rect('#fbe3cb', -30, kerb + y, W + 60, w);
    // metre marks slide past so that speed reads
    for (let m = Math.floor(cam / M / 2) * 2; m * M < cam + W + 140; m += 2) {
      const x = m * M - cam; this.poly('#b63d26', [[x, kerb + 60], [x + 40, kerb + 60], [x + 20, kerb + 70], [x - 20, kerb + 70]]);
      this.poly('#b63d26', [[x + 70, kerb + 160], [x + 124, kerb + 160], [x + 94, kerb + 174], [x + 40, kerb + 174]]);
      if (m % 50 === 0 && m > 0 && m < 500) this.at(x, kerb + 113, () => this.text(`${m} m`, 0, 0, 34, '#fbe3cb'), 1, 0.7);
    }
  },
  skyline(off, col, w, ground, tall, seed) {
    for (let i = Math.floor(off / w) - 1; i * w < off + this.W + w; i++) {
      const x = i * w - off, h = tall * (0.75 + rnd(i * seed) * 0.95), r = rnd(i + seed);
      this.rect(col, x, ground - h - 60, w - 10, h + 60);
      if (r < 0.3) this.poly(col, [[x, ground - h - 59], [x + w / 2 - 5, ground - h - 110], [x + w - 10, ground - h - 59]]);
      else if (r < 0.5) this.ell(col, x + w / 2 - 5, ground - h - 58, w * 0.36, 40);
      else if (r < 0.7) this.rect(col, x + w * 0.4, ground - h - 105, 9, 50);
      if (this.lit > 0) { this.c.globalAlpha = this.lit * 0.7; for (let k = 0; k < 8; k++) if (rnd(i * 9 + k) > 0.45) this.rect('#ffc95c', x + 18 + (k % 3) * (w - 60) / 2.4, ground - h - 34 + Math.floor(k / 3) * 38, 10, 15); this.c.globalAlpha = 1; }
    }
  },
  rows(cam, y, t, beat, calm) {
    const w = 330;
    // the sea, for the middle stretch
    const s0 = Math.floor(175 * M / w) * w - cam, s1 = Math.floor(335 * M / w) * w - cam;
    if (s1 > 0 && s0 < this.W) {
      const l = Math.max(-30, s0), r = Math.min(this.W + 30, s1);
      this.rect('#177e89', l, y - 175, r - l, 145); this.rect('#3aa5a3', l, y - 175, r - l, 10);
      for (let k = 0; k < 16; k++) { const x = ((k * 173 - cam * 0.5) % 1500 + 1500) % 1500 - 60; if (x > l && x < r - 60) this.rect('#8fd6c4', x, y - 150 + (k % 5) * 21 + (calm ? 0 : Math.sin(t * 2 + k) * 3), 44, 4); }
      for (let k = 0; k < 3; k++) { const x = ((k * 610 - cam * 0.25) % 1830 + 1830) % 1830 - 100; if (x > l + 40 && x < r - 60) this.at(x, y - 162, () => { this.poly(C.white, [[0, -70], [0, -8], [42, -8]]); this.poly('#ffd9b0', [[-5, -56], [-5, -8], [-32, -8]]); this.poly(C.red, [[-38, -4], [48, -4], [34, 12], [-26, 12]]); }); }
    }
    for (let i = Math.floor(cam / w) - 1; i * w < cam + this.W; i++) {
      const x = i * w - cam, m = i * w / M;
      if (m >= 172 && m < 333) this.prom(i, x, y, w); else this.shop(i, x, y, w);
    }
    // crowd behind a barrier, clapping on the beat
    for (let i = Math.floor(cam / 58) - 1; i * 58 < cam + this.W + 60; i++) {
      if (rnd(i * 3.3) < 0.42) continue;
      const x = i * 58 - cam + rnd(i) * 22, hop = calm ? 0 : Math.abs(Math.sin((beat + (i % 2) / 2) * Math.PI)) * 9, col = ['#fffaf0', '#2a9d8f', '#ffd23f', '#4b6cb7', '#f4a261', '#7a2e4d'][Math.floor(rnd(i + 5) * 6)];
      const sk = C.skin[Math.floor(rnd(i + 8) * 5)], h = y - 112 - rnd(i + 2) * 22 - hop;
      this.round(col, x - 19, h + 14, 38, 90, 15); this.ell(sk, x, h, 16); this.c.fillStyle = [C.ink, '#6b3a1e', '#b5532b', '#d9d2c5'][Math.floor(rnd(i + 4) * 4)];
      this.c.beginPath(); this.c.arc(x, h - 2, 17, Math.PI, 0); this.c.fill();
      if (rnd(i + 6) > 0.7) this.limb(sk, 8, [[x + 15, h + 30], [x + 27, h - 8 - hop], [x + 24, h - 26 - hop]]);
    }
    for (let i = Math.floor(cam / 150) - 1; i * 150 < cam + this.W; i++) {
      const x = i * 150 - cam; this.round(i % 2 ? C.white : C.sun, x + 3, y - 78, 144, 46, 5);
      this.text(['Walk, don’t run', 'Heel and toe', 'Mind your hat', 'City 500'][((i % 4) + 4) % 4], x + 75, y - 55, 18, C.ink, { body: true, max: 130 });
      this.rect(C.ink, x + 16, y - 33, 6, 24); this.rect(C.ink, x + 126, y - 33, 6, 24);
    }
  },
  shop(i, x, y, w) {
    const n = ((i % SHOPS.length) + SHOPS.length) % SHOPS.length, [name, col, ink] = SHOPS[n], h = 330 + rnd(i) * 150, top = y - h, glow = this.lit;
    const wall = mix(col, '#1b1647', glow * 0.45), win = mix('#bfe3dc', '#ffcf66', glow);
    this.rect(wall, x, top, w - 4, h); this.rect(dark(wall, 0.2), x + w - 34, top, 30, h);
    this.rect(mix(wall, C.white, 0.35), x - 6, top - 12, w + 8, 16);
    if (rnd(i + 1) > 0.5) { this.rect(dark(wall, 0.3), x + 40, top - 58, 34, 48); this.rect(dark(wall, 0.45), x + 35, top - 64, 44, 10); }
    for (let r = 0; top + 34 + r * 104 < y - 290; r++) for (let k = 0; k < 3; k++) {
      const wx = x + 34 + k * 92, wy = top + 30 + r * 104, on = glow < 0.3 || rnd(i * 7 + k + r * 3) > 0.35;
      this.round(mix(wall, C.white, 0.5), wx - 6, wy - 6, 60, 78, 6); this.rect(on ? win : dark(win, 0.6), wx, wy, 48, 66);
      this.rect(mix(wall, C.white, 0.5), wx + 22, wy, 4, 66); this.rect(mix(wall, C.white, 0.5), wx, wy + 30, 48, 4);
      if (rnd(i + k * 5 + r) > 0.72) { this.rect('#7b4a2b', wx - 6, wy + 68, 60, 12); for (let f = 0; f < 5; f++) this.ell(f % 2 ? C.red : C.sun, wx + 2 + f * 11, wy + 64, 8); }
    }
    const s = y - 262;
    this.round(ink, x + 14, s, w - 32, 50, 6); this.text(name, x + w / 2 - 2, s + 27, 30, wall === ink ? C.ink : mix(col, ink === C.white || ink === '#fff0cf' || ink === C.sun ? C.ink : C.white, 0.12), { max: w - 60 });
    this.rect(win, x + 26, s + 86, w - 60, 150);
    for (let k = 0; k < 8; k++) { const ax = x + 10 + k * (w - 24) / 8, aw = (w - 24) / 8; this.rect(k % 2 ? C.white : C.red, ax, s + 56, aw, 32); this.ell(k % 2 ? C.white : C.red, ax + aw / 2, s + 88, aw / 2, 10); }
  },
  prom(i, x, y, w) {
    if (i % 2) { // beach huts
      for (let k = 0; k < 2; k++) {
        const hx = x + 40 + k * 120, col = [C.red, '#2a9d8f', '#4b6cb7', '#f08a4b'][(((i + k) % 4) + 4) % 4];
        for (let s = 0; s < 5; s++) this.rect(s % 2 ? C.white : col, hx + s * 19, y - 215, 19, 190);
        this.poly(dark(col, 0.2), [[hx - 12, y - 213], [hx + 47, y - 268], [hx + 107, y - 213]]); this.rect(dark(col, 0.45), hx + 30, y - 165, 36, 130);
      }
    } else { // palm
      this.at(x + 170, y - 20, () => { this.line('#8a4b2a', 17, 'M0 0Q-14-180 22-330'); this.at(22, -330, () => { for (let k = 0; k < 7; k++) this.at(0, 0, () => this.fill(k % 2 ? '#1f6f63' : '#2a9d8f', 'M0 0Q60-52 132 22Q66-6 0 0'), 1, 1, -2.9 + k * 0.52); this.ell('#8a4b2a', -4, 8, 9); this.ell('#8a4b2a', 9, 9, 9); }); });
    }
  },
  finish(x, t) {
    const y = this.base - 80;
    this.rect(C.white, x - 8, y - 330, 14, 335);
    for (let r = 0; r < 9; r++) for (let k = 0; k < 3; k++) this.poly((r + k) % 2 ? C.ink : C.white, [[x + k * 16 - r * 5, y + r * 22], [x + 16 + k * 16 - r * 5, y + r * 22], [x + 11 + k * 16 - r * 5, y + 22 + r * 22], [x - 5 + k * 16 - r * 5, y + 22 + r * 22]]);
    this.round(C.ink, x - 60, y - 390, 300, 76, 10); this.text('Finish', x + 90, y - 350, 52, C.sun);
    this.rect(C.white, x + 190, y - 320, 14, 325);
  },
  wash(d) {
    let i = 0; while (i < SKIES.length - 2 && d > SKIES[i + 1].at) i++;
    const a = SKIES[i].wash, b = SKIES[i + 1].wash, u = Math.max(0, Math.min(1, (d - SKIES[i].at) / (SKIES[i + 1].at - SKIES[i].at))), v = a.map((n, k) => n + (b[k] - n) * u);
    if (v[3] > 0.005) this.rect(`rgba(${v[0] | 0},${v[1] | 0},${v[2] | 0},${v[3].toFixed(3)})`, -30, -30, this.W + 60, this.H + 60);
  },

  // --- hats. The origin is where the hat sits on the head.
  hat(k) {
    const f = (c, d) => this.fill(c, d), l = (c, w, d) => this.line(c, w, d);
    if (k === 'bucket') { f('#2a9d8f', 'M-20-24Q0-34 20-24L24-4H-24z'); f('#1f7a70', 'M-24-7H24L35 6Q0 14-35 6z'); }
    if (k === 'beret') { f('#7a2e4d', 'M-34-4Q-36-26 0-25Q36-24 30-6Q16 5-24 4z'); l('#7a2e4d', 5, 'M0-24L4-33'); l('#5c2039', 5, 'M-23 2Q0 7 24-1'); }
    if (k === 'party') { f('#4b6cb7', 'M0-52L22 3Q0 10-22 3z'); l(C.sun, 5, 'M-11-20Q2-14 12-20M-17-4Q2 4 19-4'); this.ell(C.red, 0, -53, 8); }
    if (k === 'cowboy') { f('#9a5b2e', 'M-22-2L-17-33Q-8-40 0-32Q8-40 17-33L22-2z'); f('#7d4722', 'M-48-12Q-30 8 0 8T48-12Q36 16 0 16T-48-12'); l('#ffd23f', 5, 'M-21-5Q0 3 21-5'); }
    if (k === 'chef') { f('#fffaf0', 'M-22 4V-18Q-42-26-32-42Q-22-56-9-49Q2-62 14-49Q33-54 34-38Q36-24 22-18V4z'); l('#d9cfbd', 4, 'M-22-10H22M-8-16V-30M9-16V-30'); }
    if (k === 'cone') { f('#f26b21', 'M-6-56H6L23-2H-23z'); f('#fffaf0', 'M-11-38H11L16-22H-16z'); f('#c94f10', 'M-32-3H32V6H-32z'); }
    if (k === 'beanie') { f(C.red, 'M-25 3Q-25-29 0-29T25 3z'); f(C.sun, 'M-9 3Q-9-29 0-29T9 3z'); f('#a92a1f', 'M20-1H44Q45 7 22 6z'); l(C.ink, 4, 'M0-29V-38'); const s = Math.cos(performance.now() / 60); this.ell('#4b6cb7', 13 * s, -40, Math.abs(15 * s) + 1, 5); this.ell('#2a9d8f', -13 * s, -40, Math.abs(15 * s) + 1, 5); }
    if (k === 'topper') { f(C.ink, 'M-23-50Q0-56 23-50L20 0H-20z'); f(C.red, 'M-21-15H21L20-2H-20z'); f(C.ink, 'M-38-3Q0 8 38-3Q36 9 0 10T-38-3'); l('#5a5390', 4, 'M-14-44L-12-20'); }
    if (k === 'viking') { f('#fff0cf', 'M-22-9Q-50-10-45-44Q-34-24-18-23zM22-9Q50-10 45-44Q34-24 18-23z'); f('#9aa3b5', 'M-27 3Q-26-32 0-34T27 3z'); f('#c58a2b', 'M-29-5H29V6H-29zM-5-34H5V0H-5z'); }
    if (k === 'pineapple') { f('#1f6f63', 'M0-40L-20-62L-6-54L0-74L7-54L20-62z'); this.ell('#f2a51e', 0, -20, 22, 26); l('#c4761a', 3, 'M-18-32L12 2M-8-43L20-11M18-32L-12 2M8-43L-20-11'); }
    if (k === 'crown') { f('#f2a51e', 'M-27 4L-31-32L-14-16L0-40L14-16L31-32L27 4z'); f('#ffd23f', 'M-27 4L-28-8H28L27 4z'); this.ell(C.red, 0, -14, 6); this.ell('#ffd23f', 0, -41, 5); this.ell('#ffd23f', -31, -33, 5); this.ell('#ffd23f', 31, -33, 5); }
  },

  // --- one walker, side on, facing right. p counts steps, so both feet are down at whole numbers.
  walker(o) {
    const { p, skin, hair, top, shorts } = o, run = o.run || 0, c = this.c;
    const A = 44 + run * 12, lift = 15 + run * 34, bob = -Math.abs(Math.sin(p * Math.PI)) * (3 + run * 10), hipY = -107 + bob;
    const foot = k => { const u = (((p + k) % 2) + 2) % 2; if (u < 1) return [A * (1 - 2 * u), 0, u < 0.12 ? -0.35 : u > 0.8 ? (u - 0.8) * 3 : 0]; const s = u - 1, e = s * s * (3 - 2 * s); return [A * (2 * e - 1), -lift * Math.sin(Math.PI * s), 0.6 - e]; };
    const leg = (k, far) => {
      const [fx, fy, r] = foot(k), sk = far ? dark(skin, 0.28) : skin, hx = far ? 5 : -3, ay = fy - 10;
      const dx = fx - hx, dy = ay - hipY, d = Math.min(107.9, Math.hypot(dx, dy)), ph = Math.atan2(dy, dx), a = Math.acos(d / 108);
      const kx = hx + 54 * Math.cos(ph - a), ky = hipY + 54 * Math.sin(ph - a), mx = (kx + fx) / 2, my = (ky + ay) / 2;
      this.limb(sk, 17, [[hx, hipY], [kx, ky], [fx, ay]]);
      this.limb(far ? dark(C.white, 0.25) : C.white, 17, [[mx, my], [fx, ay]]);
      this.limb(far ? dark(top) : top, 5, [[mx - 6, my + 2], [mx + 6, my + 2]]);
      this.limb(far ? dark(shorts, 0.35) : shorts, 28, [[hx, hipY], [hx + (kx - hx) * 0.5, hipY + (ky - hipY) * 0.5]]);
      this.at(fx, fy - 5, () => { this.fill(far ? dark(o.shoe || C.sun, 0.3) : o.shoe || C.sun, 'M-13-13H4Q10-5 25-3Q30 0 28 5H-14Q-18-4-13-13z'); this.line(far ? dark(C.white, 0.3) : C.white, 4, 'M-13 6H27'); }, 1, 1, r);
      return fx / A;
    };
    const sway = Math.cos(p * Math.PI) * 5, sh = [8 + run * 14, hipY - 76], reach = o.reach || 0;
    const arm = (s, far) => {
      let a = s * 0.85 - 0.25, b = a + 1.65; if (far === 0 && reach) { a += (2.3 - a) * reach; b += (2.5 - b) * reach; }
      const e = [sh[0] + 34 * Math.sin(a), sh[1] + 34 * Math.cos(a)], h = [e[0] + 33 * Math.sin(b), e[1] + 33 * Math.cos(b)], sk = far ? dark(skin, 0.28) : skin;
      this.limb(far ? dark(top, 0.3) : dark(top, 0.08), 20, [sh, [(sh[0] + e[0]) / 2, (sh[1] + e[1]) / 2]]);
      this.limb(sk, 13, [[(sh[0] + e[0]) / 2, (sh[1] + e[1]) / 2], e, h]); this.ell(sk, h[0], h[1], 10);
    };
    this.ell('#241f4a40', 2, 3, 58, 9);
    c.save(); if (o.scale) c.scale(o.scale, o.scale);
    const f0 = foot(0)[0] / A, f1 = foot(1)[0] / A;
    arm(-f1, 1); leg(1, true); leg(0, false);
    // torso and hips: the famous wiggle
    this.poly(top, [[sh[0] - 22, sh[1] - 8], [sh[0] + 14, sh[1] - 10], [sh[0] + 21, sh[1] + 12], [19 + sway, hipY - 4], [-20 + sway, hipY - 4]]);
    this.ell(top, sh[0] - 3, sh[1] - 2, 20, 12); if (o.belly) this.ell(top, 12, hipY - 30, 21, 24);
    this.at(-1 + sway * 0.6, hipY + 1, () => { this.round(shorts, -23, -12, 45, 28, 11); }, 1, 1, sway * 0.025);
    this.at(sh[0] + 1, hipY - 40, () => { this.round(C.white, -13, -14, 27, 26, 3); this.text(String(o.bib ?? ''), 0, 0, 17, C.ink, { body: true, max: 23 }); });
    // head
    const hx = sh[0] + 6 + run * 5, hy = sh[1] - 38;
    this.limb(dark(skin, 0.15), 15, [[sh[0], sh[1] - 4], [hx - 3, hy + 14]]);
    if (o.hairdo === 'long') this.fill(hair, `M${hx - 4} ${hy - 24}q-34 4-30 40q-3 18-16 24q24 6 36-16z`);
    if (o.hairdo === 'curly') for (let k = 0; k < 7; k++) this.ell(hair, hx - 9 + 23 * Math.cos(1.9 + k * 0.52), hy - 6 + 21 * Math.sin(1.9 + k * 0.52), 11);
    if (o.hairdo === 'pony') this.fill(hair, `M${hx - 18} ${hy - 14}q-34-8-38 24q14-10 40-8z`);
    this.ell(skin, hx, hy, 24, 25);
    this.ell(dark(skin, 0.12), hx + 25, hy + 3, 9, 7);
    c.fillStyle = hair; c.beginPath(); c.ellipse(hx - 3, hy - 4, 25, 23, 0, Math.PI * 0.86, Math.PI * 1.87); c.fill();
    this.ell(dark(skin, 0.15), hx - 7, hy + 3, 6, 8);
    if (o.band) { c.strokeStyle = o.band; c.lineWidth = 9; c.beginPath(); c.moveTo(hx - 23, hy - 8); c.lineTo(hx + 22, hy - 11); c.stroke(); }
    const face = o.face, eye = face === 'shock' ? 7.5 : 5.5;
    this.ell(C.white, hx + 13, hy - 3, eye); this.ell(C.ink, hx + 15 + (face === 'sly' ? -4 : 0), hy - 3, 2.9);
    if (face === 'cross') this.limb(C.ink, 4, [[hx + 6, hy - 14], [hx + 19, hy - 8]]);
    else this.limb(dark(hair, 0.3), 3.5, [[hx + 7, hy - 13 - (face === 'shock' ? 4 : 0)], [hx + 18, hy - 12 - (face === 'shock' ? 4 : 0)]]);
    if (o.tash) this.fill(hair, `M${hx + 21} ${hy + 9}q-10-5-17 4q8 6 18 2z`);
    if (face === 'shock' || face === 'puff') this.ell('#6b1c1c', hx + 14, hy + 15, 5, 6); else if (face === 'cross') this.limb(C.ink, 3, [[hx + 8, hy + 17], [hx + 17, hy + 14]]); else if (!o.tash) this.line(C.ink, 3, `M${hx + 6} ${hy + 13}q8 6 13-1`);
    // hats, each lagging a little more than the one below
    let y = hy - 17; const lean = o.sway || 0, tall = (o.hats || []).reduce((n, k) => n + HATS[k].h, 0);
    const fit = Math.max(0.5, Math.min(1, (o.room || 1e9) / (tall + 30))); // a very tall stack shrinks to stay on screen
    (o.hats || []).forEach((k, i) => { this.at(hx - 1 + lean * i * i * 0.5, y, () => this.hat(k), fit, fit, lean * i * 0.03 - 0.05); y -= HATS[k].h * fit; });
    arm(-f0, 0);
    if (face === 'puff') for (let k = 0; k < 3; k++) this.ell('#8fd6e8', hx + 30 + k * 7, hy - 22 + ((performance.now() / 6 + k * 17) % 40), 4, 6);
    c.restore();
    return y;
  },

  // --- a judge. up: 1 hides behind the newspaper, 0 stares at the road. card: holding up a red card.
  judge(up, card, t, shaky) {
    
    this.ell('#241f4a40', 0, 2, 44, 8);
    this.limb('#e9dcc0', 21, [[-11, -78], [-12, -8]]); this.limb('#e9dcc0', 21, [[12, -78], [13, -8]]);
    this.ell(C.ink, -17, -3, 16, 8); this.ell(C.ink, 17, -3, 16, 8);
    this.fill(C.blazer, 'M-32-160Q0-176 32-160L36-68H-36z'); this.fill(C.white, 'M-13-165L0-122L13-165z'); this.fill(C.red, 'M-5-163H5L7-132L0-122L-7-132z');
    this.ell(C.sun, -20, -132, 6);
    this.limb('#e3a876', 16, [[0, -172], [0, -164]]); this.ell('#f2c29b', 0, -194, 27, 28);
    this.fill('#d9d2c5', 'M-27-196Q-32-178-22-174L-20-198zM27-196Q32-178 22-174L20-198z');
    for (const s of [-1, 1]) { this.ell(C.white, s * 10 - 3, -198, 9, 10); this.ell(C.ink, s * 10 - 7, -197, 4); this.limb('#8d8576', 5, [[s * 17 - 3, -214 + (s < 0 ? 0 : -2)], [s * 4 - 3, -209]]); }
    this.ell('#dd9f7c', -4, -186, 7, 6); this.fill('#d9d2c5', 'M-4-181Q-14-186-24-174Q-10-170-4-175Q4-170 17-174Q6-186-4-181z');
    this.at(0, -214, () => { this.fill('#f3d58a', 'M-24-24H24V2H-24z'); this.fill(C.red, 'M-24-9H24V0H-24z'); this.ell('#e5c06a', 0, 2, 40, 7); });
    if (card) {
      this.limb(C.blazer, 19, [[26, -152], [46, -190]]); this.limb('#f2c29b', 13, [[46, -190], [48, -226]]);
      this.at(50, -262, () => { this.round(C.white, -23, -33, 46, 66, 6); this.round('#e1251b', -19, -29, 38, 58, 4); }, 1.15, 1.15, 0.12); return;
    }
    const y = -96 - up * 98 + (shaky ? Math.sin(t * 55) * 3 : 0);
    this.limb(C.blazer, 18, [[-30, -150], [-44, -112 - up * 24], [-38, y + 8]]); this.limb(C.blazer, 18, [[30, -150], [44, -112 - up * 24], [38, y + 8]]);
    this.poly('#f4ecda', [[-46, y - 36], [0, y - 30], [0, y + 40], [-46, y + 34]]); this.poly('#ded3ba', [[46, y - 36], [0, y - 30], [0, y + 40], [46, y + 34]]);
    this.text('Stroll', -22, y - 20, 17, C.ink, { max: 40 }); this.text('Weekly', 23, y - 20, 17, C.ink, { max: 40 });
    this.rect('#8d8576', -40, y - 6, 34, 18); for (let k = 0; k < 3; k++) { this.rect('#a89f8c', 6, y - 6 + k * 12, 32, 4); this.rect('#a89f8c', -40, y + 17 + k * 6, 34, 3); }
    this.ell('#f2c29b', -45, y + 6, 9); this.ell('#f2c29b', 45, y + 6, 9);
  },
  eye(x, y, r, open) {
    this.ell(open ? C.red : C.ink, x, y, r); if (open) { this.ell(C.white, x, y, r * 0.68, r * 0.45); this.ell(C.ink, x - r * 0.12, y, r * 0.28); } else this.limb(C.white, r * 0.2, [[x - r * 0.55, y], [x + r * 0.55, y]]);
  },
  shoe(x, y, s, flip, col) { this.at(x, y, () => { this.fill(col, 'M-9-34Q8-40 14-24Q17-8 11 4Q9 12 11 22Q12 38-1 39Q-14 39-14 24Q-14 12-17 0Q-21-26-9-34z'); this.line('#241f4a55', 4, 'M-12 13Q0 9 10 12M-14-12Q0-18 13-14'); }, flip * s, s); },
};
