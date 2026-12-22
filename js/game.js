// --- rules. Distances are metres, speeds metres a second, times seconds.
const RACE = 500, TIME_LIMIT = 270;
const SECTIONS = [[45, 112], [45, 122], [1e9, 132]]; // [seconds, beats per minute]
const PERFECT = 0.07, GOOD = 0.16;
const SLOW = 3, FAST = 4.1, RUN = 6.6, PUFFED = 1.9;
const RUN_TAP = 0.68;          // taps closer together than this share of a beat count as running
const RUN_COST = 30;           // puff burned per second of running, from 100
const PACE_MATCH = 0.5;        // how much rivals slow down for a slower player, 0 to 1
const REACH = 1.55;            // how close a hat must be to grab
const SIGHT = [5.6, 1.4];      // how far a judge sees, before and after
const CARDS = 3;
const RIVALS = [
  { name: 'Flo', hat: 'bucket', skin: 1, hair: '#241a1a', hairdo: 'curly', top: '#fffaf0', shorts: '#2a9d8f', band: '#2a9d8f' },
  { name: 'Barry', hat: 'party', skin: 0, hair: '#b5532b', top: '#4b6cb7', shorts: '#fffaf0', tash: 1, belly: 1 },
  { name: 'Odile', hat: 'beret', skin: 4, hair: '#241a1a', hairdo: 'pony', top: '#f4b0a0', shorts: '#7a2e4d' },
  { name: 'Hank', hat: 'cowboy', skin: 0, hair: '#d9b04a', top: '#d8392b', shorts: '#1f4e79', tash: 1, scale: 1.07 },
  { name: 'Mo', hat: 'cone', skin: 3, hair: '#1b1414', top: '#ffd23f', shorts: '#241f4a', scale: 0.93 },
  { name: 'Chef Lin', hat: 'chef', skin: 4, hair: '#241a1a', top: '#fffaf0', shorts: '#241f4a', belly: 1 },
  { name: 'Pip', hat: 'beanie', skin: 2, hair: '#6b3a1e', hairdo: 'curly', top: '#2a9d8f', shorts: '#ffd23f', scale: 0.86 },
  { name: 'Astrid', hat: 'viking', skin: 0, hair: '#e6c15a', hairdo: 'long', top: '#7a2e4d', shorts: '#fffaf0', scale: 1.06 },
  { name: 'Reginald', hat: 'topper', skin: 1, hair: '#d9d2c5', top: '#fffaf0', shorts: '#241f4a', tash: 1 },
  { name: 'Coco', hat: 'pineapple', skin: 3, hair: '#1b1414', hairdo: 'pony', top: '#f08a4b', shorts: '#1f6f63' },
  { name: 'The Champion', hat: 'crown', skin: 2, hair: '#241f4a', hairdo: 'long', top: '#fffaf0', shorts: '#d8392b', band: '#d8392b', scale: 1.1 },
];
const YOU = { skin: C.skin[2], hair: '#3a2320', hairdo: 'curly', top: '#d8392b', shorts: '#241f4a', band: '#fffaf0', bib: '12', shoe: '#fffaf0' };
const SAY = {
  perfect: ['Perfect', 'Smooth', 'What hips', 'Textbook'], good: ['Good', 'Nice', 'Tidy'], miss: ['Off beat', 'Wobble', 'Oops'],
  robbed: ['My hat!', 'Oi!', 'Rude!', 'Hey!', 'Thief!', 'Not again!'], caught: ['Running!', 'That’s a run!'], theft: ['Theft!', 'Put it back!'],
};

const NEVER = -1e9;
const $ = id => document.getElementById(id);
const canvas = $('scene');
const store = {
  get(k, d) { try { return localStorage.getItem('gtw.' + k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('gtw.' + k, v); } catch { /* private mode */ } },
};
const touch = matchMedia('(pointer: coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ordinal = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let mode = 'menu', G = null, last = performance.now();

// --- beat maths
function beatAt(t) {
  if (t < 0) return t * SECTIONS[0][1] / 60;
  let b = 0;
  for (const [len, bpm] of SECTIONS) { if (t <= len) return b + t * bpm / 60; t -= len; b += len * bpm / 60; }
}
function timeAt(b) {
  if (b < 0) return b * 60 / SECTIONS[0][1];
  let t = 0;
  for (const [len, bpm] of SECTIONS) { const n = len * bpm / 60; if (b <= n) return t + b * 60 / bpm; b -= n; t += len; }
}
const beatLen = () => { const b = Math.floor(beatAt(G.t)); return timeAt(b + 1) - timeAt(b); };

// --- setting up a race
const makeRival = (r, i, dist, speed) => ({ ...r, skin: C.skin[r.skin], i, dist, speed, v: 0, p: i * 0.37, hats: [r.hat], bib: i + 1, lane: i % 2 ? 40 : -34, robbed: NEVER, face: 'calm' });
function makeJudges() {
  const js = [];
  for (let d = 42; d < RACE - 12; d += 33 + Math.random() * 13) js.push({ d, up: 1, open: Math.random() < 0.5, next: Math.random() * 1.5, warn: 0, card: NEVER });
  return js;
}
function newGame(practice = false) {
  return {
    practice, stage: 0, count: 0, t: timeAt(practice ? -1028 : -4), from: timeAt(practice ? -1024 : 0), step: practice ? -2056 : -8,
    dist: 0, v: 0, pace: FAST, form: 0, puff: 50, puffT: 0, steps: 0, p: 0, foot: null, tap: NEVER, quick: 0, lastBeat: null, idle: 0,
    // Each rival is set so that a clean walk would catch them at a steady rate through the race.
    rivals: practice ? [] : RIVALS.map((r, i) => makeRival(r, i, 3 + i * 4.5, FAST - (3 + i * 4.5) / (8 + i * 10.8))),
    judges: practice ? [] : makeJudges(),
    hats: [], flying: [], cards: 0, safe: 0, seen: 0, streak: 0, longest: 0, perfects: 0, ran: 0, place: 12, sway: 0, swayV: 0,
    reach: 0, pops: [], bits: [], shake: 0, face: 'calm', faceT: 0, padHit: [NEVER, NEVER], end: null, camLead: 0,
  };
}
const started = () => G.t >= G.from;
const running = () => G.quick >= 2 && G.t - G.tap < 0.32 && G.puffT <= 0;
const racing = () => mode === 'play' && started() && !G.end;
const watcher = () => G.judges.find(j => j.open && j.up < 0.3 && G.dist > j.d - SIGHT[0] && G.dist < j.d + SIGHT[1]);
const target = () => G.rivals.filter(r => r.hats.length && Math.abs(r.dist - G.dist) < REACH).sort((a, b) => Math.abs(a.dist - G.dist) - Math.abs(b.dist - G.dist))[0];

function pop(text, x, y, col, size = 44) { G.pops.push({ text, x, y, col, size, t: G.t }); }
function burst(x, y, col, n) { if (!calm) for (let i = 0; i < n; i++) G.bits.push({ x, y, col, vx: (Math.random() - 0.5) * 460, vy: -100 - Math.random() * 340, r: 3 + Math.random() * 5, t: G.t }); }
function look(face, s) { G.face = face; G.faceT = G.t + s; }
const youX = () => Art.W < 900 ? Art.W * 0.27 : Art.W * 0.36;
const screenX = d => youX() + (d - G.dist) * M;

// --- input: a step with either foot, or a grab
function stepFoot(k) {
  if (!racing()) return;
  const gap = G.t - G.tap, same = G.foot === k, len = beatLen();
  G.padHit[k] = G.t; Sound.play(k ? 'right' : 'left');
  if (G.puffT > 0) { G.tap = G.t; return; }
  if (same) { G.tap = G.t; G.quick = 0; stumble('Other foot'); return; }
  G.foot = k; G.tap = G.t; G.idle = 0; G.steps++;
  if (gap < len * RUN_TAP) { G.quick++; if (G.quick === 1) G.form = Math.max(0, G.form - 0.08); return; }
  G.quick = 0;
  const beat = Math.round(beatAt(G.t)), off = Math.abs(timeAt(beat) - G.t);
  if (off > GOOD || beat === G.lastBeat) { stumble(); return; }
  G.lastBeat = beat;
  const best = off <= PERFECT;
  G.streak++; G.longest = Math.max(G.longest, G.streak); G.perfects += best;
  G.form = Math.min(1, G.form + (best ? 0.16 : 0.09)); G.puff = Math.min(100, G.puff + (best ? 5 : 3));
  if (best) Sound.play('perfect');
  if (G.practice && G.stage === 0) G.count++;
  if (G.streak % 16 === 0) { pop(`${G.streak} in a row`, 0, 0, C.sun, 50); look('sly', 1); }
  else if (G.streak < 4 || G.streak % 4 === 0) pop(pick(best ? SAY.perfect : SAY.good), 0, 0, best ? C.sun : C.white);
}
function stumble(text) {
  G.streak = 0; G.form = Math.max(0, G.form - 0.15); G.swayV += 0.5; look('shock', 0.5);
  Sound.play('miss'); pop(text || pick(SAY.miss), 0, 0, '#ffb8a8');
}
function steal() {
  if (!racing() || G.reach > 0.4) return;
  G.reach = 1;
  const r = target(), j = watcher();
  if (!r) { Sound.play('swipe'); return; }
  if (j && G.safe <= 0) { redCard(j, pick(SAY.theft), false); return; }
  const k = r.hats.pop();
  G.flying.push({ k, t: G.t, d: r.dist, lane: r.lane });
  r.robbed = G.t; r.shout = pick(SAY.robbed); look('sly', 1.2); Sound.play('steal');
  pop(k === 'crown' ? 'The crown!' : `Yoink`, 0, 0, C.sun, 56);
  burst(screenX(r.dist), Art.base - 240, C.sun, 10);
}
function redCard(j, text, drop = true) {
  j.card = G.t; j.done = true; G.cards++; G.safe = 3; G.seen = 0; G.streak = 0; G.form *= 0.4; G.quick = 0; G.tap = NEVER;
  if (!calm) G.shake = 0.35;
  look('shock', 1.2); Sound.play('whistle'); pop(text, 0, 0, '#ff9c8c', 58);
  if (G.hats.length) { const k = G.hats.pop(); G.flying.push({ k, t: G.t, lost: true }); }
  if (G.cards >= CARDS && !G.practice) end('out');
}
function end(how) {
  G.end = how; G.endT = G.t; G.time = G.t - G.from;
  if (how === 'finish') { Sound.play('finish'); for (let i = 0; i < 6; i++) burst(Art.W * i / 5, Art.base - 420, [C.sun, C.red, C.white][i % 3], 9); look('sly', 9); }
  else { Sound.play('out'); look('shock', 9); }
}

// --- the warm-up: four short lessons, then the race
const LESSONS = [
  () => `${touch ? 'Tap left, then right,' : 'Press the left arrow, then the right,'} as each ring closes on the shoe. ${Math.min(8, G.count)} of 8`,
  () => `That’s Coach ahead. Catch up, then ${touch ? 'tap the hat button' : 'press Space'} when the hat lights up.`,
  () => 'Nobody is watching. Go left, right as fast as you can to run!',
  () => 'A judge! While the newspaper is down, walk on the beat and don’t run.',
];
function practise() {
  if (G.stage === 0 && G.count >= 8) { G.stage = 1; G.rivals = [{ ...makeRival({ ...RIVALS[0], name: 'Coach', hat: 'bucket', skin: 0, hair: '#d9d2c5', hairdo: '', tash: 1, top: '#241f4a', shorts: '#fffaf0', band: '' }, 0, G.dist + 5, 2.5), bib: '' }]; }
  if (G.stage === 1) { const r = G.rivals[0]; if (r.dist < G.dist - 2.5) r.dist = G.dist + 6; if (G.hats.length) { G.stage = 2; G.puff = 100; G.ran = 0; } }
  if (G.stage === 2) { G.puff = Math.max(G.puff, 40); if (G.ran > 1.3) { G.stage = 3; G.puff = 60; G.judges = [{ d: G.dist + 13, up: 1, open: true, next: 99, warn: 0, card: NEVER }]; } }
  if (G.stage === 3) {
    const j = G.judges[0];
    if (j.done && G.t - j.card > 2.4) { G.judges = [{ d: G.dist + 13, up: 1, open: true, next: 99, warn: 0, card: NEVER }]; G.cards = 0; }
    else if (!j.done && G.dist > j.d + SIGHT[1] + 1) { startRace(); return; }
  }
  $('coach').textContent = G.stage === 3 && G.judges[0].done ? 'Red card! Three of those in a race and you are out. Try again, nice and steady.' : LESSONS[G.stage]();
}
function startRace() {
  const b = beatAt(G.t); G = newGame(); // count in without dropping a beat
  G.t = timeAt(-4 + b - Math.floor(b)); G.step = Math.floor(beatAt(G.t + 0.12) * 2) + 1;
  $('lesson').hidden = true; store.set('played', 1);
}

// --- per frame
function update(dt) { while (dt > 0) { const s = Math.min(dt, 1 / 40), g = G; tick(s); if (G !== g || mode !== 'play') return; dt -= s; } }
function tick(dt) {
  G.t += dt;
  while (timeAt(G.step / 2) < G.t + 0.12) { // queue music slightly ahead so it lands on the beat
    if (!G.end || G.end === 'finish') Sound.step(((G.step % 96) + 96) % 96, timeAt(G.step / 2) - G.t, beatLen(), started() && !G.practice);
    G.step++;
  }
  if (G.t > G.faceT) G.face = G.puffT > 0 ? 'puff' : 'calm';
  G.reach = Math.max(0, G.reach - dt * 3.2); G.shake = Math.max(0, G.shake - dt); G.safe -= dt; G.puffT -= dt;

  // you
  const run = racing() && running();
  if (run) {
    G.ran += dt; G.puff -= RUN_COST * dt;
    if (G.puff <= 0) { G.puff = 0; G.puffT = 1.7; G.quick = 0; G.form = 0; G.streak = 0; pop('Out of puff', 0, 0, '#9be0ee', 50); look('puff', 1.7); }
  }
  G.idle += dt; if (G.idle > beatLen() * 1.5) { G.form = Math.max(0, G.form - dt * 0.6); G.streak = 0; }
  let want = !started() ? 0 : G.end === 'out' ? 0 : G.end ? 2.6 : G.puffT > 0 ? PUFFED : run ? RUN : G.idle > beatLen() * 3 ? 0.8 : SLOW + (FAST - SLOW) * G.form;
  G.v += (want - G.v) * (1 - Math.exp(-dt * (run ? 6 : 4)));
  G.dist += G.v * dt;
  if (G.end === 'finish' || G.puffT > 0) G.steps += dt * 2;
  G.p += (G.steps - G.p) * (1 - Math.exp(-dt * 11));
  G.runLook = (G.runLook || 0) + ((run ? 1 : 0) - (G.runLook || 0)) * (1 - Math.exp(-dt * 12));
  // the hat tower is a damped spring
  G.swayV += (-(G.v - (G.lastV ?? G.v)) * 1.6 - G.sway * 38 * dt - G.swayV * 3.2 * dt); G.lastV = G.v;
  G.sway = clamp(G.sway + G.swayV * dt * 4 + Math.sin(G.p * Math.PI) * dt * 0.25, -0.75, 0.75);
  for (const f of G.flying) if (!f.lost && G.t - f.t > 0.45) { f.gone = true; G.hats.push(f.k); }
  G.flying = G.flying.filter(f => !f.gone && G.t - f.t < 1.6);

  // Rivals partly match your average pace, ease off when you fall far behind and dig in when you are ahead.
  if (racing()) G.pace += ((run ? FAST : Math.min(G.v, FAST)) - G.pace) * (1 - Math.exp(-dt / 12));
  const match = 1 - PACE_MATCH * (1 - G.pace / FAST);
  for (const r of G.rivals) {
    const gap = r.dist - G.dist, since = G.t - r.robbed;
    let v = started() ? r.speed * match * (1 - clamp(gap < 0 ? (gap + 3) * 0.012 : (gap - 30) * 0.005, gap < 0 ? -0.08 : 0, gap < 0 ? 0 : 0.12)) : 0;
    if (since < 1.3) v *= 0.55; else if (since < 9 && !G.practice) v *= 0.97;
    r.v += (v - r.v) * (1 - Math.exp(-dt * 3)); r.dist += r.v * dt; r.p += r.v * dt / 1.75;
    r.face = since < 1.3 ? 'shock' : since < 8 ? 'cross' : 'calm';
  }
  const place = 1 + G.rivals.filter(r => r.dist > G.dist).length;
  if (!G.end && !G.practice) { if (place < G.place && started() && G.t - (G.passT || NEVER) > 1.5) { G.passT = G.t; Sound.play('pass'); if (place === 1) pop('In the lead', 0, 0, C.sun, 54); } G.place = place; }

  // judges read, twitch the paper as a warning, then stare
  for (const j of G.judges) {
    if (!G.practice || j.next > 90) j.next -= G.practice ? 0 : dt;
    if (j.done && G.t - j.card > 2) j.open = false;
    else if (!j.done && j.next <= 0) {
      if (j.open) { j.open = false; j.next = 1.3 + Math.random() * 1.5; }
      else if (!j.warn) { j.warn = 1; j.next = 0.55; if (Math.abs(j.d - G.dist) < 9) Sound.play('rustle'); }
      else { j.warn = 0; j.open = true; j.next = 1.5 + Math.random() * 1.1; }
    }
    j.up += ((j.open ? 0 : 1) - j.up) * (1 - Math.exp(-dt * 14));
  }
  const w = racing() && watcher();
  if (w && run && G.safe <= 0) { G.seen += dt; if (G.seen > 0.28) redCard(w, pick(SAY.caught)); } else G.seen = Math.max(0, G.seen - dt);

  if (G.practice && started()) { practise(); return; }
  if (!G.end && G.dist >= RACE) end('finish');
  else if (!G.end && G.t - G.from > TIME_LIMIT) end('late');
  if (G.end && G.t - G.endT > (G.end === 'finish' ? 2.6 : 2)) finish();
}

function draw(now) {
  const t = now / 1000;
  Art.begin(canvas, G && mode === 'play' ? G.shake : 0);
  if (mode === 'menu') { drawMenu(t); return; }
  const x0 = youX(), cam = G.dist * M - x0, beat = beatAt(G.t), base = Art.base, W = Art.W;
  Art.street(cam, t, beat, calm);
  Art.wash(G.dist);
  const w = watcher();
  if (!G.practice && Math.abs(screenX(RACE) - W / 2) < W) Art.finish(screenX(RACE), t);

  for (const j of G.judges) {
    const x = screenX(j.d); if (x < -500 || x > W + 480) continue;
    if (j.up < 0.6 && !j.done) { // what the judge can see
      const l = x - SIGHT[0] * M, r = x + SIGHT[1] * M, y = base + 8;
      Art.c.globalAlpha = (1 - j.up) * (w === j ? 0.5 : 0.32);
      Art.poly(w === j ? '#ff5a45' : C.sun, [[x - 8, base - 278], [l, y], [r, y]]); Art.ell(w === j ? '#ff5a45' : C.sun, (l + r) / 2, y, (r - l) / 2, 34);
      Art.c.globalAlpha = 1;
    }
    Art.at(x, base - 84, () => Art.judge(j.up, G.t - j.card < 2, t, !calm && (j.warn || (j.open && j.up > 0.3 && !j.done))));
  }
  const goal = racing() ? target() : null;
  const you = () => {
    const y = Art.walker({ ...YOU, p: G.p, run: G.runLook, hats: G.hats, room: base - mapY() - 250, sway: calm ? 0 : G.sway, face: G.face, reach: Math.sin(Math.min(1, G.reach) * Math.PI) });
    G.top = base + y;
  };
  const cast = G.rivals.map(r => ({ y: base + r.lane, f: () => {
    const x = screenX(r.dist); if (x < -120 || x > W + 120) return;
    Art.at(x, base + r.lane, () => {
      const y = Art.walker(r) * (r.scale || 1);
      if (r === goal) { Art.c.globalAlpha = 0.9; Art.ring(C.sun, 7, 14, y + 6, 46 + (calm ? 0 : Math.sin(t * 14) * 4)); Art.c.globalAlpha = 1; }
      if (G.t - r.robbed < 1.3) { Art.round(C.white, -36, y - 74, 116, 46, 14); Art.poly(C.white, [[8, y - 32], [30, y - 32], [14, y - 12]]); Art.text(r.shout, 22, y - 51, 25, C.ink, { max: 100 }); }
    });
  } }));
  cast.push({ y: base, f: () => Art.at(x0, base, you) });
  cast.sort((a, b) => a.y - b.y).forEach(a => a.f());

  // Judges can be hidden by walkers, so their eye is always on show.
  for (const j of G.judges) if (!j.done) { const x = screenX(j.d); if (x > -60 && x < W - 30) Art.eye(x, base - 372 + (j.warn && !calm ? Math.sin(t * 50) * 3 : 0), 25, j.open); }

  for (const f of G.flying) {
    const a = G.t - f.t;
    if (f.lost) Art.at(x0 - a * 230, Math.min(base + 20, G.top - 20 - 300 * a + 700 * a * a), () => Art.hat(f.k), 1, 1, -a * 5);
    else { const u = Math.min(1, a / 0.45), sx = screenX(f.d); Art.at(sx + (x0 + 14 - sx) * u, (base + f.lane - 215) * (1 - u) + G.top * u - Math.sin(u * Math.PI) * 120, () => Art.hat(f.k), 1.15, 1.15, u * 6.283); }
  }
  drawMap(t);
  if (!G.end) drawPads(beat, goal, w);
  drawPuff(x0, base);

  for (const b of G.bits) { const a = G.t - b.t; Art.c.globalAlpha = Math.max(0, 1 - a / 0.9); Art.ell(b.col, b.x + b.vx * a, b.y + b.vy * a + 700 * a * a, b.r); }
  // Only the newest few words stay up, stacked so that they never overlap.
  G.pops = G.pops.filter(p => G.t - p.t < 0.8).slice(-2); G.bits = G.bits.filter(b => G.t - b.t < 0.9);
  G.pops.forEach((p, i) => {
    const a = G.t - p.t, n = G.pops.length - 1 - i; Art.c.globalAlpha = Math.min(1, (0.8 - a) * 4) * (n ? 0.45 : 1);
    Art.text(p.text, Math.min(W - 170, Math.max(190, x0 + 210)), base - 345 - n * 58 - (calm ? 0 : a * 26), p.size * Math.min(1, 0.6 + a * 5), p.col, { edge: C.ink, max: 330 });
  });
  Art.c.globalAlpha = 1;
  if (mode === 'over') return;
  const big = !started() ? (G.practice ? 'Warm-up' : beat < -2 ? 'On your marks' : beat < -1 ? 'Get set' : 'Walk!') : G.end === 'finish' ? `${ordinal(G.place)} place` : G.end === 'out' ? 'Disqualified' : G.end === 'late' ? 'Too late' : beat < 1.2 && !G.practice ? 'Walk!' : '';
  if (big) Art.text(big, W / 2, Art.H * 0.34, 92, C.sun, { edge: C.ink, max: W - 60 });
}
const mapY = () => (innerHeight < 420 ? 84 : 96) / Art.S;
// progress strip: everyone's place on the road, and where the judges stand
function drawMap(t) {
  if (G.practice) return;
  const W = Art.W, w = Math.min(W - 60, 660), x = (W - w) / 2, y = mapY() + 8, at = d => x + clamp(d / RACE, 0, 1) * w;
  Art.round(C.ink, x - 16, y - 13, w + 32, 26, 13); Art.round('#5a5390', x, y - 3, w, 6, 3); Art.round(C.sun, x, y - 3, Math.max(1, at(G.dist) - x), 6, 3);
  for (const j of G.judges) if (!j.done) Art.eye(at(j.d), y, 7, j.open);
  for (const r of G.rivals) Art.ell(r.top === YOU.top ? '#ff8d6b' : r.top, at(r.dist), y, 5.5);
  Art.ell(C.white, at(G.dist), y, 12); Art.ell(C.red, at(G.dist), y, 9);
  // a heads-up at the edge of the screen before the judge appears
  const j = G.judges.find(j => !j.done && j.d > G.dist && screenX(j.d) > W - 30 && j.d - G.dist < 26);
  if (j && racing()) { const jy = Art.base - 235; Art.round(C.ink, W - 146, jy - 32, 170, 64, 14); Art.eye(W - 108, jy, 23, j.open); Art.text(`${Math.round(j.d - G.dist)} m`, W - 44, jy + 1, 28, C.white, { max: 74 }); }
}
const padAt = () => { const x = Art.W / 2, y = Art.H - Math.min(118, (Art.H - Art.base) * 0.44); return { x, y, dx: Math.min(208, Art.W / 2 - 104), r: 66 }; };
function drawPads(beat, goal, w) {
  const { x, y, dx, r } = padAt(), phase = ((beat % 1) + 1) % 1;
  for (const k of [0, 1]) {
    const px = x + (k ? dx : -dx), next = G.foot === null ? k === 0 : G.foot !== k, hit = clamp(1 - (G.t - G.padHit[k]) * 7, 0, 1);
    Art.ell('#241f4a55', px, y + 7, r); Art.ell(next ? C.sun : '#7f2a1e', px, y + hit * 5, r - hit * 4); Art.shoe(px, y - 2 + hit * 5, 1.05, k ? 1 : -1, next ? C.ink : '#cf7d68');
    if (next && G.puffT <= 0) { const u = phase; Art.c.globalAlpha = 0.35 + u * 0.65; Art.ring(C.white, 7, px, y, r + 5 + (1 - u) * 46); Art.c.globalAlpha = 1; if (u > 0.88 || u < 0.12) Art.ring(C.white, 10, px, y, r + 4); }
    if (!touch) Art.text(k ? '→' : '←', px + (k ? r + 26 : -r - 26), y, 32, C.white, { body: true });
  }
  const on = !!goal, danger = on && w;
  Art.ell('#241f4a55', x, y + 7, r - 6); Art.ell(danger ? '#e1251b' : on ? C.white : '#7f2a1e', x, y, r - 6);
  Art.c.globalAlpha = on ? 1 : 0.35; const k = on ? goal.hats[goal.hats.length - 1] : 'topper'; Art.at(x, y + (HATS[k].h > 38 ? 20 : 12), () => Art.hat(k), 0.95); Art.c.globalAlpha = 1;
  if (on) Art.text(danger ? 'Not now' : touch ? 'Steal' : 'Steal: Space', x, y - r - 14, 28, C.white, { edge: C.ink });
}
function drawPuff(x, base) {
  if (G.end || !started()) return;
  const w = 128, low = G.puff < 20 || G.puffT > 0;
  Art.round(C.ink, x - w / 2 - 5, base + 17, w + 10, 22, 11); Art.round(low ? '#ff5a45' : '#8fe0cf', x - w / 2, base + 22, Math.max(8, w * G.puff / 100), 12, 6);
  Art.text('Puff', x - w / 2 - 34, base + 29, 21, C.white, { body: true });
}
// Menu picture: you, mid-stride, with an impressive haul and an unhappy field behind.
function drawMenu(t) {
  const p = calm ? 0.12 : t * 1.7, W = Art.W, deck = document.querySelector('.deck').getBoundingClientRect();
  Art.base = deck.top / Art.S - 34;
  Art.street(calm ? 4000 : 4000 + t * 90, t, t * 1.8, calm);
  const s = clamp((Art.base - $('menu').firstElementChild.getBoundingClientRect().bottom / Art.S) / 455, 0.6, 1.45), x = W / 2;
  const put = (o, dx, dy, k = 1) => Art.at(x + dx * s, Art.base + dy, () => Art.walker(o), s * k);
  Art.at(x + 270 * s, Art.base - 70, () => Art.judge(1, false, t, false), s * 0.9);
  const r = i => ({ ...RIVALS[i], skin: C.skin[RIVALS[i].skin], bib: i + 1, p: p + i * 0.4 });
  put({ ...r(7), face: 'cross' }, -230, -30, 0.92); put({ ...r(3), face: 'shock' }, -140, 12);
  if (W > 900) { put({ ...r(1), face: 'cross' }, -420, 4); put({ ...r(9), hats: ['pineapple'] }, 400, 8); put({ ...r(5), face: 'cross' }, -540, -28, 0.95); }
  put({ ...YOU, p, face: 'sly', hats: ['cowboy', 'viking', 'topper', 'cone', 'crown'], sway: calm ? 0 : Math.sin(p * Math.PI) * 0.12 }, 60, 6, 1.1);
}
function hud() {
  $('place').textContent = G.practice ? '–' : ordinal(G.place);
  $('place').nextElementSibling.textContent = G.practice ? 'warm-up' : 'of 12';
  $('clock').textContent = clock(G.practice ? 0 : clamp(G.end ? G.time : G.t - G.from, 0, 999));
  $('metres').textContent = G.practice ? 'Not timed' : `${Math.max(0, Math.ceil(RACE - G.dist))} m to go`;
  $('hats').textContent = G.hats.length; $('hats').nextElementSibling.textContent = G.hats.length === 1 ? 'hat' : 'hats';
  [...$('cards').children].forEach((e, i) => e.classList.toggle('on', i < G.cards));
  $('cards').setAttribute('aria-label', `${G.cards} of ${CARDS} red cards`);
}
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.25); last = Math.max(last, now);
  if (mode === 'play') { update(dt); hud(); }
  draw(now);
  requestAnimationFrame(frame);
}
// Bring the game clock up to the moment of a tap, so judging doesn't wait for a frame.
function catchUp() { if (mode === 'play') { const now = performance.now(); update(clamp((now - last) / 1000, 0, 0.25)); last = now; } }

// --- screens
function show(m) {
  mode = m; document.body.className = m;
  $('paused').hidden = m !== 'pause'; $('over').hidden = m !== 'over';
  $('lesson').hidden = !(G && G.practice && m === 'play');
}
function start(practice) { Sound.unlock(); G = newGame(practice); $('coach').textContent = 'A quick warm-up first. Listen for the beat.'; last = performance.now(); show('play'); canvas.focus(); }
function pause() { if (mode === 'play' && !G.end) { show('pause'); $('resumeBtn').focus(); } }
function resume() { Sound.unlock(); G.quick = 0; last = performance.now(); show('play'); canvas.focus(); }
function home() { G = null; best(); show('menu'); $('startBtn').focus({ preventScroll: true }); }
function best() {
  const t = +store.get('time', 0), h = +store.get('hats', 0), p = +store.get('place', 0);
  $('bestLine').textContent = p ? `Your best: ${ordinal(p)} place, ${clock(t)}, and ${h} ${h === 1 ? 'hat' : 'hats'} in one race.` : '';
}
function verdict() {
  const h = G.hats.length, p = G.place;
  if (G.end === 'out') return ['Disqualified', 'Three red cards. The committee has reviewed the footage, and that was jogging.'];
  if (G.end === 'late') return ['Swept up', 'The street sweeper overtook you. It was very polite about it.'];
  if (p === 1 && h === 11) return ['Kingpin of the pavement', 'First place and every single hat. The city has no gold and no headwear left.'];
  if (p === 1 && h >= 6) return ['Grand walk larceny', 'You took the lead, the medal and most of the hats.'];
  if (p === 1) return ['Champion walker', h ? 'First place, plus a little something for the hat stand.' : 'First place, and not one theft. Are you feeling all right?'];
  if (h >= 7) return ['Hat burglar', 'You lost the race and won the wardrobe.'];
  if (p <= 3) return ['On the podium', 'Fast hips, light fingers, and a wobbly little step to stand on.'];
  if (h >= 3) return ['Petty pedestrian', 'A respectable walk and a suspicious silhouette.'];
  return p <= 8 ? ['Brisk stroller', 'Solid pace. Somebody’s nan is impressed.'] : ['Leisurely suspect', 'You enjoyed the scenery. The hats enjoyed their freedom.'];
}
function finish() {
  const done = G.end === 'finish', h = G.hats.length, oldT = +store.get('time', 0), oldP = +store.get('place', 0), oldH = +store.get('hats', 0), news = [];
  if (done) {
    if (!oldP || G.place < oldP) store.set('place', G.place);
    if (!oldT || Math.floor(G.time) < Math.floor(oldT)) { store.set('time', G.time); if (oldT) news.push('New best time.'); }
    if (h > oldH) { store.set('hats', h); if (oldP) news.push('New hat record.'); }
  }
  const [a, b] = verdict(); $('rank').textContent = a; $('rankLine').textContent = b;
  $('endPlace').textContent = done ? ordinal(G.place) : '–'; $('endHats').textContent = `${h}/11`;
  $('endTimeLabel').textContent = done ? 'Time' : 'Distance'; $('endTime').textContent = done ? clock(G.time) : `${Math.floor(G.dist)} m`;
  $('detail').textContent = [...news, `Longest streak ${G.longest} steps, ${G.perfects} perfect.`, G.ran > 0.5 ? `You ran for ${Math.round(G.ran)} ${Math.round(G.ran) === 1 ? 'second' : 'seconds'}, which nobody needs to know.` : ''].join(' ').trim();
  $('shareBtn').textContent = 'Copy result';
  show('over'); $('againBtn').focus({ preventScroll: true });
}
async function share() {
  const url = location.protocol.startsWith('http') && !/claude/.test(location.hostname) ? ' ' + location.href.split('#')[0] : '';
  const what = G.end === 'finish' ? `finished ${ordinal(G.place)} of 12 in ${clock(G.time)} with ${G.hats.length} stolen ${G.hats.length === 1 ? 'hat' : 'hats'}` : `was thrown out after ${Math.floor(G.dist)} metres`;
  try { await navigator.clipboard.writeText(`I ${what} in Grand Theft Walking.${url}`); $('shareBtn').textContent = 'Copied'; } catch { $('shareBtn').textContent = 'Copying is blocked here'; }
}
function sound() { Sound.setMuted(!Sound.muted); store.set('muted', Sound.muted ? 1 : 0); label(); }
function label() { document.querySelectorAll('.soundBtn').forEach(b => { b.textContent = Sound.muted ? 'Sound off' : 'Sound on'; }); }

// --- events
canvas.addEventListener('pointerdown', e => {
  e.preventDefault(); if (mode !== 'play') return;
  catchUp(); if (mode !== 'play') return;
  const x = e.clientX / Art.S, y = e.clientY / Art.S, p = padAt();
  if (Math.hypot(x - p.x, y - p.y) < p.r + 16) steal(); else stepFoot(x < p.x ? 0 : 1);
});
addEventListener('keydown', e => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || $('howto').open) return;
  if (e.code === 'Escape') { if (mode === 'play') pause(); else if (mode === 'pause') resume(); return; }
  if (mode !== 'play' || (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter'))) return;
  const k = { ArrowLeft: 0, KeyA: 0, ArrowRight: 1, KeyD: 1, Space: 2, ArrowUp: 2, KeyW: 2 }[e.code];
  if (k === undefined) return;
  e.preventDefault(); catchUp(); if (mode === 'play') k === 2 ? steal() : stepFoot(k);
});
for (const n of ['contextmenu', 'dblclick']) canvas.addEventListener(n, e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('blur', pause);
$('startBtn').onclick = () => start(!store.get('played', 0));
$('againBtn').onclick = () => start(false);
$('practiceBtn').onclick = () => { $('howto').close(); start(true); };
$('howBtn').onclick = () => $('howto').showModal();
$('skipBtn').onclick = () => { startRace(); canvas.focus(); };
$('pauseBtn').onclick = pause; $('resumeBtn').onclick = resume; $('quitBtn').onclick = home; $('homeBtn').onclick = home; $('shareBtn').onclick = share;
document.querySelectorAll('.soundBtn').forEach(b => { b.onclick = sound; });

Sound.muted = store.get('muted', '0') === '1';
label(); best(); show('menu');
document.fonts?.load('20px Shrikhand'); document.fonts?.load('700 20px Rubik');
requestAnimationFrame(frame);
