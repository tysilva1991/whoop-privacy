/* Every sound is made on the spot: no recordings, and the tunes are written for this game.
   Nothing starts until the first tap, because phones will not allow it. */
{
  const { clamp } = QB;
  const midi = n => 440 * Math.pow(2, (n - 69) / 12), LOUD = 1.7;

  class Sound {
    constructor() { this.ctx = null; this.on = true; this.musicOn = true; this.track = null; this.hype = 0; this.want = null; }

    /* must be called from a tap */
    unlock() {
      const old = this.ctx, now = performance.now(), seen = this.seen; this.seen = null;
      if (old && old.state === 'running') { if (seen && now - seen.at > 700 && old.currentTime === seen.t) { /* iPhones can come back from a call "running" but stuck: start over */ try { old.close().catch(() => {}); } catch (e) { /* gone */ } this.ctx = null; this.want = this.track || this.want; this.track = null; } else this.seen = seen && now - seen.at < 700 ? seen : { at: now, t: old.currentTime }; }
      if (!this.ctx) {
        const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
        try { this.ctx = new A(); } catch (e) { return; }
        const c = this.ctx;
        this.out = c.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.ratio.value = 5; const last = c.createGain(); last.gain.value = 0.85; this.out.connect(last); last.connect(c.destination);
        this.fx = c.createGain(); this.fx.gain.value = this.on ? LOUD : 0; this.fx.connect(this.out);
        this.mus = c.createGain(); this.mus.gain.value = 0; this.mus.connect(this.out);
        const n = c.sampleRate * 2, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.noise = buf;
        this.makeCrowd(); const h = this.hype; this.hype = -1; this.crowd(Math.max(0, h));
        if (this.want) { const w = this.want; this.want = null; this.music(w); }
      }
      this.wake();
    }
    sleep() { this.seen = null; if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
    wake() { const c = this.ctx; if (c && c.state !== 'running' && c.state !== 'closed') { this.seen = null; c.resume().catch(() => {}); } } /* iPhones also have a state of their own, 'interrupted' */
    set(on, music) { this.on = on; this.musicOn = music; if (!this.ctx) return; const t = this.ctx.currentTime; this.fx.gain.setTargetAtTime(on ? LOUD : 0, t, 0.05); this.mus.gain.setTargetAtTime(music && this.track ? this.level : 0, t, 0.1); }

    /* ---- building blocks ---- */
    tone(o) { /* f, to, t (start), d, v, type, a (attack), out, cut */
      const c = this.ctx, t = o.t || c.currentTime, g = c.createGain(), s = c.createOscillator(); s.type = o.type || 'sine';
      s.frequency.setValueAtTime(o.f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.slide || o.d)); if (o.bend) s.detune.setValueAtTime(o.bend, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v, t + (o.a || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
      let tail = g; if (o.cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cut; g.connect(f); tail = f; }
      s.connect(g); tail.connect(o.out || this.fx); s.start(t); s.stop(t + o.d + 0.03);
    }
    hiss(o) { /* f, to, q, t, d, v, a, kind */
      const c = this.ctx, t = o.t || c.currentTime, g = c.createGain(), s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = this.noise; s.loop = true;
      f.type = o.kind || 'bandpass'; f.frequency.setValueAtTime(o.f, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.d); f.Q.value = o.q || 0.8;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v, t + (o.a || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
      s.connect(f); f.connect(g); g.connect(o.out || this.fx); s.start(t, Math.random() * 1.6); s.stop(t + o.d + 0.03);
    }
    chord(notes, t, d, v, type = 'sawtooth', cut = 2400, out) { for (const n of notes) for (const b of [-6, 6]) this.tone({ f: midi(n), t, d, v: v / notes.length, type, cut, bend: b, a: 0.012, out }); }

    makeCrowd() {
      const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.7;
      this.cf = c.createBiquadFilter(); this.cf.type = 'bandpass'; this.cf.frequency.value = 620; this.cf.Q.value = 0.55;
      const low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 2100;
      this.cg = c.createGain(); this.cg.gain.value = 0; const w = c.createGain(); w.gain.value = 1; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.31; lg.gain.value = 0.16; l.connect(lg); lg.connect(w.gain); l.start();
      s.connect(this.cf); this.cf.connect(low); low.connect(w); w.connect(this.cg); this.cg.connect(this.fx); s.start();
    }
    /* 0 silent, 1 deafening */
    crowd(v) { v = clamp(v, 0, 1.3); if (!this.ctx || Math.abs(v - this.hype) < 0.012) return; this.hype = v; const t = this.ctx.currentTime; this.cg.gain.setTargetAtTime(v * 0.17, t, 0.25); this.cf.frequency.setTargetAtTime(520 + v * 520, t, 0.3); }
    swell(v = 0.5, d = 1.8) { if (this.ctx) { this.hiss({ f: 700, to: 1500, q: 0.5, d, v: v * 0.75, a: 0.22 }); this.hiss({ f: 1900, to: 1200, q: 0.9, d: d * 0.8, v: v * 0.3, a: 0.3 }); } }
    groan(v = 0.35) { if (this.ctx) this.hiss({ f: 620, to: 240, q: 1.1, d: 1.3, v, a: 0.12 }); }

    play(name, o = {}) {
      const c = this.ctx; if (!c || !this.on || c.state !== 'running') return; const t = c.currentTime + 0.002, T = x => this.tone(x), H = x => this.hiss(x);
      switch (name) {
        case 'tap': T({ f: 520, to: 760, d: 0.08, v: 0.3, type: 'triangle' }); break;
        case 'card': H({ f: 2600, to: 900, d: 0.11, v: 0.6, q: 1.4 }); T({ f: 340, to: 220, d: 0.09, v: 0.26, type: 'triangle' }); break;
        case 'back': T({ f: 480, to: 300, d: 0.1, v: 0.28, type: 'triangle' }); break;
        case 'hut': for (const [k, f] of [[0, 210], [0.15, 250]]) { T({ f, to: f * 0.72, t: t + k, d: 0.11, v: 0.3, type: 'sawtooth', cut: 1200 }); H({ f: 1300, t: t + k, d: 0.06, v: 0.4, q: 2 }); } break;
        /* the thumps carry plenty of middle, because a phone speaker cannot play the bottom */
        case 'snap': H({ f: 1900, to: 500, d: 0.1, v: 0.9, q: 0.9 }); T({ f: 250, to: 110, d: 0.1, v: 0.5, type: 'triangle' }); break;
        case 'throw': H({ f: 500, to: 2600, d: 0.28, v: 1.1, q: 1.1, a: 0.03 }); break;
        case 'rocket': H({ f: 400, to: 4200, d: 0.5, v: 1.3, q: 0.8, a: 0.02 }); T({ f: 160, to: 900, d: 0.4, v: 0.26, type: 'sawtooth', cut: 2200 }); break;
        case 'catch': T({ f: 340, to: 150, d: 0.13, v: 0.6, type: 'triangle' }); H({ f: 1500, d: 0.08, v: 1, q: 0.7 }); break;
        case 'hit': { const v = clamp(o.v || 0.7, 0.3, 1); T({ f: 220, to: 60, d: 0.26, v: 0.8 * v, type: 'triangle' }); H({ f: 1000, to: 220, d: 0.2, v: 1.6 * v, q: 0.6 }); H({ f: 2600, d: 0.06, v: 0.7 * v, q: 0.6 }); break; }
        case 'bump': T({ f: 200, to: 100, d: 0.09, v: 0.22, type: 'triangle' }); H({ f: 800, d: 0.05, v: 0.3 }); break;
        case 'whoosh': H({ f: 900, to: 2900, d: 0.22, v: 0.9, q: 1.6, a: 0.03 }); break;
        case 'perfect': [76, 81, 88].forEach((n, i) => T({ f: midi(n), t: t + i * 0.045, d: 0.26, v: 0.2, type: 'triangle' })); H({ f: 1400, to: 5200, d: 0.28, v: 0.6, q: 1.2 }); break;
        case 'truck': T({ f: 180, to: 46, d: 0.36, v: 0.9, type: 'triangle' }); H({ f: 700, to: 170, d: 0.3, v: 1.9, q: 0.5 }); H({ f: 2200, d: 0.07, v: 0.8, q: 0.6 }); break;
        case 'bat': H({ f: 1100, to: 500, d: 0.11, v: 1.2, q: 0.8 }); T({ f: 270, to: 150, d: 0.09, v: 0.35, type: 'triangle' }); break;
        case 'bounce': T({ f: 220, to: 120, d: 0.09, v: 0.4, type: 'triangle' }); H({ f: 900, d: 0.04, v: 0.3 }); break;
        case 'whistle': for (const [k, d] of o.two ? [[0, 0.12], [0.17, 0.34]] : [[0, 0.36]]) { const s = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain(); s.type = 'square'; s.frequency.value = 2350; l.frequency.value = 34; lg.gain.value = 120; l.connect(lg); lg.connect(s.frequency); g.gain.setValueAtTime(0.0001, t + k); g.gain.linearRampToValueAtTime(0.055, t + k + 0.01); g.gain.setValueAtTime(0.055, t + k + d - 0.04); g.gain.linearRampToValueAtTime(0.0001, t + k + d); s.connect(g); g.connect(this.fx); s.start(t + k); l.start(t + k); s.stop(t + k + d + 0.02); l.stop(t + k + d + 0.02); } break;
        case 'first': this.chord([62, 66, 69], t, 0.18, 0.22); this.chord([64, 69, 73], t + 0.14, 0.45, 0.24); break;
        case 'td': [[62, 66, 69], [62, 66, 69], [67, 71, 74], [69, 73, 76], [74, 78, 81]].forEach((n, i) => this.chord(n, t + [0, 0.13, 0.26, 0.5, 0.76][i], [0.14, 0.14, 0.26, 0.28, 1.4][i], 0.34)); for (let i = 0; i < 6; i++) this.drum('snare', t + 0.76 + i * 0.09, 0.45); this.drum('crash', t + 0.76, 0.5); this.swell(0.7, 3); break;
        case 'win': [[62, 66, 69], [67, 71, 74], [66, 69, 74], [69, 73, 76], [74, 78, 81]].forEach((n, i) => this.chord(n, t + i * 0.24, i === 4 ? 1.9 : 0.28, 0.34)); this.drum('crash', t + 0.96, 0.5); this.swell(0.7, 3.6); break;
        case 'lose': [[62, 65, 69], [60, 64, 67], [58, 62, 65], [57, 61, 64]].forEach((n, i) => this.chord(n, t + i * 0.32, i === 3 ? 1.5 : 0.36, 0.2, 'triangle', 1600)); break;
        case 'bad': T({ f: 233, to: 185, d: 0.32, v: 0.2, type: 'sawtooth', cut: 1300 }); T({ f: 220, to: 165, t: t + 0.2, d: 0.55, v: 0.22, type: 'sawtooth', cut: 1200 }); break;
        case 'boot': T({ f: 260, to: 70, d: 0.2, v: 0.8, type: 'triangle' }); H({ f: 1500, to: 400, d: 0.1, v: 1.3 }); break;
        case 'doink': T({ f: 620, d: 0.5, v: 0.32, type: 'triangle' }); T({ f: 1540, d: 0.32, v: 0.14 }); break;
        case 'heat': [62, 69, 74, 78, 81].forEach((n, i) => T({ f: midi(n), t: t + i * 0.055, d: 0.22, v: 0.15, type: 'square', cut: 3000 })); break;
        case 'point': T({ f: midi(74), d: 0.1, v: 0.17, type: 'triangle' }); T({ f: midi(81), t: t + 0.08, d: 0.24, v: 0.17, type: 'triangle' }); break;
        case 'buy': [62, 66, 69, 74].forEach((n, i) => T({ f: midi(n + 12), t: t + i * 0.06, d: 0.24, v: 0.14, type: 'triangle' })); this.drum('kick', t, 0.5); break;
        case 'tick': T({ f: 1150, d: 0.05, v: 0.2, type: 'square', cut: 3400 }); break;
        case 'clap': H({ f: 1300, d: 0.1, v: 0.9 * (o.v || 1), q: 0.8 }); H({ f: 1500, t: t + 0.018, d: 0.12, v: 0.7 * (o.v || 1), q: 0.7 }); break;
        case 'horn': for (const n of [50, 57, 62]) T({ f: midi(n), d: 1.1, v: 0.13, type: 'sawtooth', cut: 1500, a: 0.05 }); break;
        case 'thunder': H({ f: 340, to: 90, d: 2.8, v: 1.5, q: 0.4, a: 0.03, kind: 'lowpass' }); break;
      }
    }

    drum(k, t, v, out) {
      if (k === 'kick') { this.tone({ f: 140, to: 44, t, d: 0.2, slide: 0.09, v, out }); } else if (k === 'snare') { this.hiss({ f: 2000, t, d: 0.13, v: v * 0.6, q: 0.5, out }); this.tone({ f: 210, to: 150, t, d: 0.08, v: v * 0.4, out }); } else if (k === 'tap') this.hiss({ f: 2600, t, d: 0.045, v: v * 0.4, q: 0.8, out });
      else if (k === 'hat') this.hiss({ f: 8200, t, d: 0.035, v: v * 0.3, kind: 'highpass', out }); else if (k === 'open') this.hiss({ f: 7600, t, d: 0.2, v: v * 0.26, kind: 'highpass', out }); else if (k === 'crash') this.hiss({ f: 5200, t, d: 1.1, v: v * 0.32, kind: 'highpass', out }); else if (k === 'tom') this.tone({ f: 120, to: 70, t, d: 0.18, v, out });
    }

    /* ---- tunes ---- */
    music(name) {
      if (!this.ctx) { this.want = name; return; }
      if (this.track === name) return; this.track = name;
      this.level = name === 'field' ? 0.3 : 0.42; const t = this.ctx.currentTime;
      this.mus.gain.setTargetAtTime(name && this.musicOn ? this.level : 0, t, name ? 0.12 : 0.25);
      this.step = 0; this.nextT = t + 0.1; if (!this.clock) this.clock = setInterval(() => this.pump(), 40);
    }
    pump() {
      const c = this.ctx; if (!this.track || !this.musicOn || c.state !== 'running') { if (c) this.nextT = Math.max(this.nextT, c.currentTime + 0.05); return; }
      const tune = TUNES[this.track], len = 60 / tune.bpm / 4; if (this.nextT < c.currentTime) this.nextT = c.currentTime + 0.05;
      while (this.nextT < c.currentTime + 0.16) { const sw = this.step % 2 ? len * (tune.swing || 0) : 0; tune.play(this, this.step, this.nextT + sw, len); this.step++; this.nextT += len; }
    }
  }

  /* [step, note, length] per bar, notes counted from D4 */
  const LEAD = [
    [[0, 12, 3], [3, 10, 1], [4, 7, 4], [10, 5, 2], [12, 7, 4]], [[8, 5, 2], [10, 7, 2], [12, 10, 2], [14, 12, 2]], [[0, 14, 3], [3, 12, 3], [6, 10, 2], [8, 9, 4], [12, 7, 4]], [[0, 5, 3], [4, 7, 3], [8, 9, 6]],
    [[0, 8, 3], [3, 10, 3], [6, 12, 4], [10, 15, 5]], [[0, 14, 3], [3, 12, 3], [6, 10, 5], [12, 7, 4]], [[0, 12, 8], [10, 7, 2], [12, 10, 2], [14, 12, 2]], [[0, 11, 4], [4, 7, 4], [8, 4, 6]]
  ];
  const ROOT = [38, 38, 43, 43, 34, 36, 38, 33], TRI = [[62, 65, 69], [62, 65, 69], [59, 62, 67], [59, 62, 65], [58, 62, 65], [60, 64, 67], [62, 65, 69], [57, 61, 64]];
  const BASS = [[0, 0], [3, 0], [6, 12], [8, 0], [11, 7], [14, 10]];
  const TUNES = {
    menu: {
      bpm: 104, swing: 0.16, play(S, n, t, len) {
        const bar = Math.floor(n / 16), b = bar % 8, s = n % 16, pass = Math.floor(bar / 8) % 4, m = S.mus;
        if (s === 0 || s === 7 || s === 10) S.drum('kick', t, 0.55, m); if (s === 4 || s === 12) S.drum('snare', t, 0.42, m); if (s % 2 === 0) S.drum(s === 14 ? 'open' : 'hat', t, 0.4, m); if (b === 7 && s > 11) S.drum('snare', t, 0.16 + (s - 12) * 0.08, m); if (n % 128 === 0 && n) S.drum('crash', t, 0.4, m);
        for (const [p, o] of BASS) if (p === s) S.tone({ f: midi(ROOT[b] + (b === 7 && o === 10 ? 7 : o)), t, d: len * 2.4, v: 0.36, type: 'triangle', cut: 900, out: m });
        if (s === 2 || s === 6 || s === 10 || s === 13) for (const k of TRI[b]) S.tone({ f: midi(k), t, d: 0.09, v: 0.05, type: 'square', cut: 1900, out: m });
        if (pass !== 0) for (const [p, k, l] of LEAD[b]) if (p === s) { S.tone({ f: midi(62 + k), t, d: len * l + 0.05, v: 0.12, type: 'square', cut: 2300, a: 0.01, out: m }); if (pass === 3) S.tone({ f: midi(50 + k), t, d: len * l, v: 0.08, type: 'triangle', a: 0.01, out: m }); }
      }
    },
    field: { /* a drumline between snaps */
      bpm: 118, play(S, n, t) {
        const s = n % 16, b = Math.floor(n / 16) % 4, m = S.mus, acc = [1, 0, 0, 0.6, 0, 0, 0.8, 0, 0.4, 0, 0.7, 0, 1, 0, 0.5, 0][s];
        S.drum(acc ? 'snare' : 'tap', t, acc ? 0.2 + acc * 0.34 : 0.26, m); if ([0, 6, 8].includes(s) || (b === 3 && s === 14)) S.drum('kick', t, 0.7, m); if (b === 3 && s > 9 && s % 2 === 0) S.drum('tom', t, 0.55, m); if (s === 0 && b === 0) S.drum('crash', t, 0.34, m); if ((s === 4 || s === 12) && b % 2) S.drum('open', t, 0.4, m);
      }
    }
  };

  QB.TUNES = TUNES; QB.sound = new Sound();
  QB.canBuzz = typeof navigator.vibrate === 'function'; /* not on iPhone */
  QB.apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  QB.buzz = (p, on) => { if (on !== false && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) { /* not allowed here */ } } };
}
