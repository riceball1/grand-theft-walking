// Every sound is synthesised here, so the game ships no audio files.
// The music is an original swing blues, led (of course) by a walking bass.
const Sound = {
  ctx: null, out: null, muted: false, plucks: {},

  // Must be called from a tap or key press, or browsers keep audio locked.
  unlock() {
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.out = this.ctx.createGain();
        this.out.connect(this.ctx.createDynamicsCompressor()).connect(this.ctx.destination);
        this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      this.ctx.resume();
      this.setMuted(this.muted);
    } catch { this.ctx = null; }
  },
  setMuted(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 0.8; },
  live() { return this.ctx && this.ctx.state === 'running'; },

  env(vol, at, len, attack = 0.003) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    g.connect(this.out);
    return g;
  },
  tone(f0, f1, vol, at, len, type = 'sine', attack) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f1, at + len * 0.6);
    o.connect(this.env(vol, at, len, attack));
    o.start(at); o.stop(at + len);
  },
  hiss(freq, q, vol, at, len, attack) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter();
    s.buffer = this.noise; s.loop = true;
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    s.connect(f).connect(this.env(vol, at, len, attack));
    s.start(at, Math.random() * 0.5); s.stop(at + len);
  },
  // Karplus-Strong string: a burst of noise in a short averaging loop.
  pluck(freq, vol, at) {
    let b = this.plucks[freq];
    if (!b) {
      const sr = this.ctx.sampleRate, n = Math.round(sr / freq), len = Math.floor(sr * 0.9);
      b = this.plucks[freq] = this.ctx.createBuffer(1, len, sr);
      const d = b.getChannelData(0);
      let low = 0;
      for (let i = 0; i < n; i++) d[i] = low += (Math.random() * 2 - 1 - low) * 0.35;
      for (let i = n; i < len; i++) d[i] = 0.497 * (d[i - n] + d[Math.max(0, i - n - 1)]);
      for (let i = 0; i < len; i++) d[i] *= 1 - i / len;
    }
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b; g.gain.value = vol;
    s.connect(g).connect(this.out); s.start(at);
  },
  note: n => 440 * 2 ** ((n - 69) / 12),

  // Twelve bars in G. Each bar walks four notes up or down to the next chord.
  roots: [43, 48, 43, 43, 48, 48, 43, 43, 50, 48, 43, 50],
  walks: [[0, 4, 7, 9], [0, 4, 7, 6], [0, 4, 5, 6], [12, 10, 7, 4], [0, 4, 7, 9], [10, 9, 7, 4], [0, 4, 7, 9], [12, 10, 9, 8], [0, 4, 7, 4], [0, 4, 2, 1], [0, 4, 7, 9], [0, -3, -5, -6]],
  // Tune, in half beats, two bars a line. Rests are gaps.
  tune: [
    67, , , 70, , 71, 74, , 72, , , , 67, , , ,
    67, , , 70, , 71, 74, , 76, , 74, , 71, , 67, ,
    72, , , 75, , 76, 79, , 76, , , , 72, , , ,
    67, , , 70, , 71, 74, , 71, , 67, , 64, , , ,
    74, , 78, , 81, , 78, 74, 72, , 76, , 79, , 76, 72,
    71, , 74, , 67, , , , 69, , 66, , 62, , , ,
  ],
  // n counts half beats. The off-beat is played late for swing.
  step(n, delay, beatLen, full) {
    if (!this.live()) return;
    const off = n % 2, at = this.ctx.currentTime + Math.max(0, delay) + (off ? beatLen * 0.16 : 0), bar = Math.floor(n / 8) % 12, beat = Math.floor(n / 2) % 4;
    if (!off) {
      const f = this.note(this.roots[bar] + this.walks[bar][beat]);
      this.pluck(f, 1, at); this.tone(f, f * 0.995, 0.24, at, 0.26, 'triangle');
      this.hiss(7000, 1, 0.1, at, 0.12);
      if (beat % 2) { this.hiss(2100, 3, 0.55, at, 0.07); this.hiss(1500, 4, 0.3, at + 0.008, 0.06); } // finger snap
    } else if (beat % 2) this.hiss(8000, 1, 0.07, at, 0.08);
    if (!full) return;
    const m = this.tune[n % 96];
    if (m) { const f = this.note(m); this.tone(f, f, 0.1, at, 0.24, 'square', 0.012); this.tone(f * 2, f * 2, 0.05, at, 0.2, 'triangle', 0.012); }
  },
  play(name) {
    if (!this.live()) return;
    const t = this.ctx.currentTime;
    if (name === 'left' || name === 'right') { this.tone(name === 'left' ? 190 : 230, 70, 0.4, t, 0.09, 'triangle'); this.hiss(1200, 1, 0.2, t, 0.05); }
    if (name === 'perfect') { this.tone(1175, 1180, 0.1, t, 0.2); this.tone(1760, 1765, 0.07, t + 0.04, 0.2); }
    if (name === 'miss') this.tone(160, 100, 0.3, t, 0.2, 'sawtooth');
    if (name === 'steal') { this.tone(300, 1300, 0.3, t, 0.22, 'triangle'); this.hiss(3000, 0.8, 0.35, t, 0.2, 0.05); this.tone(1568, 1568, 0.16, t + 0.18, 0.3); this.tone(2093, 2093, 0.14, t + 0.26, 0.4); }
    if (name === 'swipe') this.hiss(1800, 1, 0.3, t, 0.16, 0.05);
    if (name === 'rustle') for (let i = 0; i < 4; i++) this.hiss(5200, 1, 0.24, t + i * 0.08, 0.06, 0.01);
    if (name === 'whistle') for (let i = 0; i < 9; i++) this.tone(i % 2 ? 2350 : 2150, i % 2 ? 2150 : 2350, 0.2, t + i * 0.05, 0.08, 'square', 0.01);
    if (name === 'pass') [71, 74, 79].forEach((n, i) => this.tone(this.note(n), this.note(n), 0.13, t + i * 0.06, 0.2, 'square', 0.01));
    if (name === 'finish') { [67, 71, 74, 79, 83, 86].forEach((n, i) => this.tone(this.note(n), this.note(n), 0.16, t + i * 0.09, 0.5, 'square', 0.01)); this.hiss(1000, 0.4, 0.5, t, 2.4, 0.4); }
    if (name === 'out') [67, 66, 65, 64].forEach((n, i) => this.tone(this.note(n - 12), this.note(n - 12.4), 0.25, t + i * 0.3, i === 3 ? 0.9 : 0.28, 'sawtooth', 0.02));
  },
};
