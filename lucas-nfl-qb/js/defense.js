/* One snap with the other team on offense. It is the same football as sim.js: the rivals run one of the plays by themselves,
   and the thumb moves one Seattle defender. In here the rivals attack +y like any offense. The screen shows it turned half way
   round (see `turned` in view.js), so Seattle always goes up the field. */
{
  const { clamp, lerp, hyp, wrapAngle } = QB, HALF = QB.FIELD.half, gap = (a, b) => hyp(a.x - b.x, a.y - b.y);

  /* How defense feels at each level.
     run: speed of the defender under the thumb. auto: the same while no thumb is steering. zoom: Easy mode, the most he can sprint to get there in time (yards a second).
     stay: Easy mode, you are Lucas from the snap to the whistle. mates and wrap: how often a plain tackle holds, for the others and for you.
     green: extra seconds in which a tap is perfect. early: how long a tap that came too soon still counts, in seconds. trip: seconds on the ground after a miss.
     reach: how near the ball you must be, in yards. gold: how much farther than the receiver you may be and still catch it. strip: how often a perfect tackle knocks the ball loose.
     magnet and cone: how far, and from how wide, the thumb is bent toward the ball. hang: how long blockers hold you. slow: speed of the field as the ring closes. pace: speed the rest of the time.
     first: when their quarterback starts to look for somebody. look: how long he stares before he throws. float: how long his passes hang. freeze: how often a rush catches him standing still.
     wits: how well their runners pick a way through, and how often he thinks again. react: how slowly the other defenders catch on. shed: how long their blocks last. base: extra strength for weak rivals. */
  const GUARD = {
    easy: {
      kid: true, stay: true, zoom: 12.5, run: 1.2, auto: 0.95, wrap: 0.9, mates: 0.5, green: 0.2, early: 0.6, trip: 0.3, reach: 1.9, gold: 0.25, strip: 0.07, magnet: 0.8, cone: 1.25, hang: 0.14, slow: 0.3, pace: 0.9, first: 1.15, look: 0.75, float: 1.4, freeze: 0.28, wits: 0.7, pick: 0.35, react: 1.5, shed: 1.35, base: 0.3,
      up: { zoom: 11, run: 1.12, wrap: 0.8, mates: 0.47, green: 0.12, early: 0.4, reach: 1.6, gold: 0.05, strip: 0.055, first: 1, look: 0.58, float: 1.22, freeze: 0.16, wits: 0.88, react: 1.55, shed: 1.25, base: 0.36 }
    },
    rookie: { run: 1.13, auto: 0.9, wrap: 0.76, mates: 0.73, green: 0.1, early: 0.16, trip: 0.75, reach: 1.2, gold: -0.25, strip: 0.05, magnet: 0.5, cone: 0.9, hang: 0.34, slow: 0.42, pace: 1, first: 1.05, look: 0.55, float: 1.14, freeze: 0.18, wits: 0.65, pick: 0.4, react: 1, base: 0.7 },
    pro: { run: 1.09, auto: 0.88, wrap: 0.68, mates: 0.74, green: 0.04, early: 0.08, trip: 0.85, reach: 1.3, gold: -0.2, strip: 0.045, magnet: 0.35, cone: 0.75, hang: 0.45, slow: 0.55, pace: 1, first: 0.95, look: 0.42, float: 1.07, freeze: 0.2, wits: 0.85, pick: 0.4, react: 1, base: 0.32 },
    legend: { run: 1.05, auto: 0.86, wrap: 0.58, mates: 0.74, green: 0, early: 0, trip: 0.95, reach: 1.15, gold: -0.4, strip: 0.04, magnet: 0.15, cone: 0.6, hang: 0.6, slow: 0.72, pace: 1, first: 0.88, look: 0.3, float: 1.02, freeze: 0.15, wits: 1, pick: 0.4, react: 1, base: 0.2 }
  };
  const NUMS = { X: 17, Z: 81, Y: 86, B: 28 }, FRONT = [{ num: 70 }, { num: 64 }, { num: 78 }];

  class Stand extends QB.Play {
    /* o: los and first (from their own goal line), call, flip, def, level, form, edge (how strong the rivals are here, see Match.edge), stop (Seattle's Defense upgrades: every one still counts against the very best), num, legs, wise (how used they are to Lucas rushing, 0 to 3), lesson, wet, rng */
    constructor(o) {
      const lv = Object.assign({ assist: 1, lock: 8, spd: 1, shed: 1, foe: 1, wob: 1, grab: 0, tough: 0, window: 0, pips: 0, threat: 1 }, QB.slide(GUARD[o.level] || GUARD.pro, o.form)), t = clamp((o.edge - 1.5) / 5 + (lv.base || 0), -0.2, 1.5 - 0.19 * (o.stop || 0)), cast = {}, wise = o.wise || 0;
      const c = t - 0.5; lv.mates -= 0.12 * c; lv.wrap -= 0.1 * c; lv.freeze *= 1 - 0.5 * c; lv.react *= 1 + 0.25 * c; /* good teams are hard to bring down and hard to surprise */
      if (o.lesson) Object.assign(lv, { wrap: 1, strip: 0, wits: 0, early: 0.6, trip: 0.3, freeze: 0.6 }); /* the first stops ever, with a coach: see guard.js */
      for (const k in QB.MATES) { const m = QB.MATES[k]; cast[k] = Object.assign({}, m, { num: NUMS[k], name: '', skin: null, spd: m.spd * (0.95 + 0.07 * t), hands: m.hands - 0.04 + 0.06 * t, power: m.power + 0.04 * t }); }
      super(Object.assign({}, o, { lv, cast, front: FRONT, num: 12, lefty: false, skill: { arm: 3 * t, touch: 5 * t, line: 4.5 * t, hands: 2 * t }, foe: { rush: 6.5 - 3.5 * t, back: 6.5 - 2.5 * t, cover: 7 - 3.5 * t } }));
      this.turned = true; this.power = t; this.pad = { x: 0, y: 0, on: false }; this.ring = null; this.eye = null; this.since = 9; this.jumps = 0; this.eager = 0; this.free = 0; this.sure = false; this.grade = 0; this.look = 0;
      for (const d of this.back.concat(this.front)) d.top = d.spd;
      for (const d of this.back.concat(this.front)) d.name = QB.GUARDS[d.slot];
      this.me = this.lucas = this.back[1]; this.lucas.num = o.num === undefined ? 7 : o.num; this.lucas.name = 'Lucas'; for (const p of this.back.concat(this.front)) if (p !== this.lucas && p.num === this.lucas.num) p.num = 45; /* nobody else wears his number */ this.lucas.top *= 1 + (o.legs || 0) * 0.012; this.pips = this.maxPips = 2 + (o.legs >= 2 ? 1 : 0);
      this.hold = lv.first + this.rng.range(0, 0.35) + (1 - t) * 0.12 - wise * 0.1;
      const b = this.elig.B; if (!this.call.run && !this.call.screen && b.job !== 'stay' && this.rng.chance(0.2 + wise * 0.22)) { b.job = 'stay'; b.path = null; } /* sometimes the back stays in to block, more often once they expect Lucas */
    }

    /* The usual line-up with Lucas in the middle. He has the back, who is the cheapest man to leave alone when the thumb takes Lucas somewhere else. */
    lineUp() {
      super.lineUp(); const L = this.los, [w, me, , , s] = this.back, E = this.elig, side = Math.sign(E.Y.x) || 1, def = this.def, mark = (d, p, cush) => { d.mode = 'man'; d.mark = p; d.zone = null; d.cush = cush; }, zone = (d, x, y, wide, tall) => { d.mode = 'zone'; d.mark = null; d.zone = { x, y: Math.min(y, 107.5), w: wide, h: tall, deep: false }; };
      const place = (d, x, y) => { d.x = d.x0 = x; d.y = d.y0 = Math.min(y, 107); d.trail.forEach((v, i) => { d.trail[i] = i % 4 === 0 ? d.x : i % 4 === 1 ? d.y : 0; }); };
      place(me, -0.8 * side, L + (def === 'goal' ? 3.4 : def === 'prevent' ? 11 : 5.4)); me.blitz = false;
      if (def === 'three') { zone(w, side * 6.4, L + 7, 6.5, 6); place(w, side * 5, L + 5); zone(me, -side * 4, L + 7, 7, 6); } else if (def === 'zblitz') zone(me, 0, L + 7, 8, 6); else if (def === 'prevent') zone(me, 0, L + 14, 9, 8); else {
        mark(me, E.B, 5); if (def === 'blitz') { mark(s, E.Y, 7); place(s, E.Y.x * 0.9, L + 8.5); } else { mark(w, E.Y, 4.5); place(w, side * clamp(Math.abs(E.Y.x) * 0.8, 2.6, 6), L + (def === 'goal' ? 2.4 : 4.9)); }
      }
    }

    /* ---------------- each moment ---------------- */
    step(dt) {
      const me = this.me; this.since += dt; if (this.free > 0) this.free -= dt; if (this.stuck && !me.pair) this.free = 0.9; this.stuck = !!me.pair;
      if (this.phase === 'pre') this.shuffle(dt); else if (!this.over) { this.think(dt); this.choose(); this.steer(dt); }
      super.step(dt); if (this.eager > 0) { this.eager -= dt; if (this.prime) { this.eager = 0; this.tap(); } }
    }
    /* before the snap Lucas may creep around on his own side of the ball */
    shuffle(dt) {
      const d = this.me, p = this.pad, v = p.on ? 5 : 0; this.push(d, -p.x * v, -p.y * v, dt); d.x = clamp(d.x + d.vx * dt, -15, 15); d.y = clamp(d.y + d.vy * dt, this.los + 1.7, Math.min(this.los + 15, 107)); d.h = QB.dampAngle(d.h, Math.PI, 11, dt);
      const moving = hyp(d.vx, d.vy) > 0.6; if (moving !== (d.act === 'move')) this.act(d, moving ? 'move' : 'set2');
    }

    /* who has it right now? null while it is in the air */
    get holder() { return this.phase === 'live' && this.ball.state !== 'toss' ? this.qb : this.quarry; } /* the same, but it does not give a run away before the handoff */
    get quarry() { return this.phase === 'run' ? this.carrier : this.phase === 'live' && this.ball.state === 'held' ? (this.call.run ? this.runner : this.qb) : null; }
    get green() { return 0.24 + this.lv.green * 0.6; }
    /* can the defender under the thumb get a hand on the pass? */
    get near() { const b = this.ball, d = this.me, left = Math.max(0, b.T - b.t); return this.phase === 'air' && d.down <= 0 && !d.pair && hyp(d.x - b.x1, d.y - b.y1) - d.spd * left * 0.9 < this.lv.reach; }
    /* and is he first in line? Then he can catch it, not just knock it away */
    get gold() { if (this.golden !== undefined) return this.golden; const b = this.ball, d = this.me, p = this.target; return this.near && b.T - b.t < 0.9 && (!p || hyp(p.x - b.x1, p.y - b.y1) + this.lv.gold > hyp(d.x - b.x1, d.y - b.y1)); }

    /* a tap now is perfect */
    get prime() { if (this.over) return false; const b = this.ball; return this.phase === 'air' ? !this.tapped && this.near && b.T - b.t < 0.2 + this.lv.green : this.phase === 'ret' ? !!this.threat && this.threat.t < this.green : !!(this.ring && this.ring.hot); }
    /* a tap now is worth something, so a finger that lands counts at once */
    get ripe() { const b = this.ball; return this.prime || (!this.over && (this.phase === 'air' ? !this.tapped && this.near && b.T - b.t < 0.42 + this.lv.green : !!this.lv.kid && !!this.ring)); }
    /* how fast time should run: slower when it matters */
    get tempo() {
      const lv = this.lv, b = this.ball; if (this.over) return 1; const g = this.phase === 'ret' ? this.threat : this.ring; if (g && (g.hot || g.t < 0.5) && (this.phase !== 'ret' || (this.pips > 0 && this.me.dodge <= 0))) return lv.slow;
      return this.phase === 'air' && b.T - b.t < 0.42 + lv.green && this.near && !this.tapped ? Math.min(lv.pace, lv.kid ? 0.38 : 0.6) : lv.pace;
    }

    /* ---- the thumb ---- */
    steer(dt) {
      const d = this.me, p = this.pad, lv = this.lv, on = p.on, to = this.goal(d); this.zoom = false;
      if (this.phase === 'air' && this.grade === 2 && d.down <= 0 && !d.pair) { /* a perfect jump gets there: that is what green means */ const b = this.ball, dx = b.x1 - d.x, dy = b.y1 - d.y, m = hyp(dx, dy) || 1, s = Math.min(16, Math.max(0, m - 0.6) / Math.max(0.05, b.T - b.t)); d.hand = true; this.push(d, dx / m * s, dy / m * s, dt, 90); return; }
      let v = d.top * (on ? lv.run : lv.auto), a = Math.atan2(-p.x, -p.y), right = false;
      if (to) { const off = wrapAngle(Math.atan2(to.x - d.x, to.y - d.y) - a); if (Math.abs(off) < lv.cone) { a += off * lv.magnet; right = true; } }
      if (on && right && lv.zoom && this.phase !== 'ret') { /* a sprint to get there in time */ const far = hyp(to.x - d.x, to.y - d.y), left = this.ball.T - this.ball.t, k = this.phase === 'air' ? far / Math.max(0.15, left - 0.1) : this.phase === 'run' ? v + (far - 4) * 0.8 : 0; if (k > v * 1.06) { v = Math.min(k, lv.zoom); this.zoom = far > 1.5; } }
      d.spd = v; d.hand = on && this.phase !== 'ret'; if (!d.hand || d.down > 0 || d.pair || d.lunge) return;
      v *= lerp(0.55, 1, clamp(hyp(p.x, p.y), 0, 1)); this.push(d, Math.sin(a) * v, Math.cos(a) * v, dt, 30); d.face = null; this.act2(d, 'move'); if (d.react > 0) d.react = 0;
      if (this.phase === 'live' && d.y < this.los + 1.2 && d.mode !== 'rush') { d.mode = 'rush'; d.blitz = true; if (!this.call.run) this.rushed = true; } /* now the line has to deal with Lucas too */
    }
    /* where the ball can be met */
    goal(d) {
      if (this.phase === 'air') return { x: this.ball.x1, y: this.ball.y1 }; const c = this.quarry; if (!c) return null;
      let t = 0; for (let i = 0; i < 3; i++) t = Math.min(1.4, hyp(c.x + c.vx * t - d.x, c.y + c.vy * t - d.y) / d.spd); return { x: clamp(c.x + c.vx * t, -HALF, HALF), y: c.y + c.vy * t };
    }

    /* ---- whose thumb? ---- Lucas's, whenever Lucas can do something about it. When the ball goes too far away, the player goes along: to the defender who can do most, twice in a snap at most. Never in Easy mode. */
    choose() {
      const me = this.me, lv = this.lv;
      if (this.phase === 'air' && !this.sent) {
        this.sent = true; const b = this.ball, late = d => Math.max(0, hyp(d.x - b.x1, d.y - b.y1) - lv.reach * 0.7) / (d.top * lv.run) - b.T, lost = me.down > 0 || me.pair; me.goBall = true; me.react = Math.min(me.react, 0.14); if (lv.stay || (!lost && late(me) < 0.05)) return;
        let best = me, bs = lost ? 99 : late(me) - 0.25; for (const d of this.back) if (d !== me && d.down <= 0 && !d.pair && late(d) < bs) { bs = late(d); best = d; } if (best !== me) this.swap(best); return;
      }
      if (lv.stay || this.phase !== 'run' || this.jumps > (this.call.run ? 0 : 1) || this.since < 0.6 || me.lunge) return;
      const c = this.carrier, far = d => { const g = gap(d, c); return g + (d.y < c.y - 0.5 ? (c.y - d.y) * 0.9 : 0) + (d.role === 'DL' ? 2 : 0) + (d.pair ? 3 : 0); }; let best = null, bs = me.down > 0.15 ? 99 : far(me) - 5;
      for (const d of this.men) if (d.side === 'D' && d !== me && d.down <= 0 && !d.pair && !d.lunge && far(d) < bs) { bs = far(d); best = d; } if (best) this.swap(best);
    }
    /* The new one runs to the ball by himself until the thumb moves again: see `swap` in guard.js. */
    swap(d) { const was = this.me; was.hand = false; was.spd = was.top; if (was.lunge) was.lunge = null; this.me = d; this.since = 0; this.jumps++; this.eager = 0; this.free = 0; this.stuck = false; this.sure = false; this.warm = null; this.pad.on = false; d.goBall = true; d.react = Math.min(d.react, 0.14); this.emit('swap', { p: d, from: was }); }

    /* ---- the tap: tackle, sack, swat or catch. One meaning: get him now. ---- */
    tap() {
      if (this.over || this.phase === 'pre') return null; const d = this.me, b = this.ball, lv = this.lv; if (this.phase === 'ret') return this.dodge();
      if (d.down > 0 || d.lunge || d.pair) return null;
      if (this.phase === 'air') {
        const left = b.T - b.t, now = left < 0.2 + lv.green; if (this.tapped || !this.near || left > 0.42 + lv.green || (lv.kid && !now)) { if (!this.tapped && lv.early) this.eager = lv.early; return null; }
        this.golden = this.gold; this.tapped = true; this.grade = now ? 2 : 1; d.reach = b; this.act(d, 'reach', 0.5); d.jump = 0.5; this.emit('jump', { p: d, grade: this.grade, gold: this.golden }); return 'jump';
      }
      const r = this.ring; if (!r) return null; if (!r.hot && (lv.kid || r.t < this.green + lv.early)) { this.eager = lv.early; return null; } /* a little early: the dive waits for green */
      const c = r.c, k = 0.14, dx = c.x + c.vx * k - d.x, dy = c.y + c.vy * k - d.y, m = hyp(dx, dy) || 1, v = Math.max(d.spd * 1.15 + 2, r.hot ? hyp(c.vx, c.vy) + 5.5 : 0);
      this.sure = r.hot; d.lunge = { t: r.hot ? 0.62 : 0.32, vx: dx / m * v, vy: dy / m * v }; d.face = Math.atan2(dx, dy); this.act(d, 'lunge', r.hot ? 0.4 : 0.32); this.emit('lunge', { p: d, mine: true }); return 'dive';
    }

    watch() {
      this.threat = null; this.ring = null; if (this.over) return; const d = this.me;
      if (this.phase === 'ret') { const c = this.carrier; let best = 0.75; for (const p of this.men) if (p.side === 'O' && p.down <= 0) { const t = this.ttc(p, c); if (t < best && gap(p, c) < 7) { best = t; this.threat = { d: p, t }; } } return; }
      const c = this.quarry; if (!c || d.down > 0 || d.pair || d.lunge) { this.warm = null; return; } const g = gap(d, c), t = Math.min(this.ttc(d, c), Math.max(0, g - 1.05) / 3.4);
      if (t < 0.75 && g < 6) { const hot = t < this.green || (this.warm === c && g < 3.4); this.ring = { c, t, hot }; this.warm = hot ? c : null; } else this.warm = null; /* once green it stays green while he is close */
    }

    contact(dt) { super.contact(dt); if (!this.over && this.phase !== 'ret') this.clash(dt); }
    clash(dt) {
      const d = this.me, c = this.quarry, l = d.lunge; if (l) { l.t -= dt; d.vx = l.vx; d.vy = l.vy; if (l.t <= 0) { d.lunge = null; d.down = this.lv.trip; this.sure = false; this.act(d, 'whiff', Math.min(0.4, this.lv.trip), 1); this.emit('whiff', { p: d, mine: true, gone: !c }); return; } }
      if (!c || c.down > 0) return; const g = gap(d, c);
      if (l) { const v = hyp(l.vx, l.vy), hx = c.x + c.vx * 0.06 - d.x, hy = c.y + c.vy * 0.06 - d.y, m = hyp(hx, hy) || 1, k = 1 - Math.exp(-(this.sure ? 16 : 2.6) * dt); l.vx = lerp(l.vx, hx / m * v, k); l.vy = lerp(l.vy, hy / m * v, k); if (g < (this.sure ? 1.35 : 1.1)) this.hit(d, c); } else if (d.down <= 0 && !d.pair && g < 1.02) this.hit(d, c);
    }
    hit(d, c) {
      const mine = d === this.me, lv = this.lv, sure = mine && this.sure; if (c !== this.carrier && c !== this.qb) { this.carrier = c; c.ball = 'carry'; this.qb.ball = null; } /* met before the handoff was done */
      if (sure || (lv.kid && d.role === 'S') || this.rng.chance(clamp((mine ? lv.wrap : lv.mates) - c.power * 0.5 + (c.bent ? 0.2 : 0) - (mine && d.lunge ? 0.12 : 0), 0.1, 0.98))) { this.tackle(d, c); return; }
      const s = Math.sign(d.x - c.x) || 1; c.bent = true; c.slow = 0.35; this.beaten(d, s, mine ? lv.trip : 1.1); this.act(c, c.power > 0.18 ? 'truck' : this.rng.chance(0.5) ? 'spin' : 'juke', 0.42, -s); if (Math.abs(c.x - s * 2) < HALF - 1) c.vx -= s * 3; this.emit('slip', { p: c, d, x: c.x, y: c.y, mine });
    }
    tackle(d, c) {
      const mine = d === this.me; this.how = { mine, sure: mine && this.sure }; this.strip = this.rng.chance(mine && this.sure ? this.lv.strip : 0.008); super.tackle(d, c);
      if (this.result && this.result.fumble) { c.ball = null; Object.assign(this.ball, { state: 'loose', x: c.x, y: c.y, z: 1.3, vx: this.rng.range(-3, 3), vy: this.rng.range(-4, 0), vz: 5.5 }); this.emit('loose', { p: c, x: c.x, y: c.y }); }
    }
    finish(kind, o = {}) {
      if (this.over) return; if (kind === 'td' && this.how && this.how.mine && this.how.sure && this.carrier.y < 99.7) { kind = 'tackle'; o = { y: 99.4, by: this.me }; } /* a perfect tackle does not fall over the line */
      super.finish(kind, o); const r = this.result; r.mine = !r.td && (!!(this.how && this.how.mine) || (kind === 'int' && this.thief === this.lucas) || !!this.swatted); r.sure = !!(this.how && this.how.sure); r.rushed = !!this.rushed;
      if (this.strip && (kind === 'tackle' || kind === 'sack') && !r.safety && !r.oob) { r.fumble = true; r.turnover = true; }
    }

    /* ---- blockers ---- */
    engage(o, d, hold, run) { if (d === this.me) { if (this.free > 0) return; hold *= this.lv.hang; } super.engage(o, d, hold, run); }

    /* ---- the pass comes down ---- */
    flight(d, rocket) { return super.flight(d, rocket) * this.lv.float; }
    arrive() {
      const d = this.me, b = this.ball, g = hyp(d.x - b.x1, d.y - b.y1), inside = Math.abs(b.x1) < HALF + 0.15 && b.y1 < 110.2;
      if (this.grade && inside && d.down <= 0 && !d.pair && g < this.lv.reach + 0.15) { /* first in line and right on time: caught. Otherwise knocked down. */
        if (this.grade === 2 && this.golden) { this.pick(d); return; } if (this.grade === 2 || this.golden || this.rng.chance(0.75)) { this.swatted = true; this.knock(d, 'bat'); return; }
      }
      super.arrive();
    }
    pick(d) { this.thief = d; super.pick(d); if (this.over) return; if (d !== this.me) this.swap(d); d.hand = false; d.spd = d.top; this.pips = this.maxPips; }

    /* ---- running an interception back: the same steering and dodging as on offense ---- */
    ret(dt) {
      const c = this.carrier, s = this.pad, lv = this.lv; this.retT += dt; if (c.y <= 0) { this.finish('int', { y: 0, turnover: true, six: true }); return; } let near = null, bd = 8; for (const p of this.men) if (p.side === 'O' && p.down <= 0) { const g = gap(p, c); if (p.y < c.y + 1 && g < bd) { bd = g; near = p; } }
      let dx = near ? clamp((c.x - near.x) * 0.5, -0.9, 0.9) : -Math.sign(c.x) * 0.2, dy = 1, k = 1; if (s.on) { dx = -s.x * 1.12; dy = 0.74 + s.y * 0.66; if (s.y < -0.6 && Math.abs(s.x) < 0.5) k = 0.55; }
      const m = hyp(dx, dy) || 1, v = c.top * lv.run * 0.98 * k * (1 - (lv.kid ? 0.3 : 0.2) * clamp((this.retT - 0.8) / 1.5, 0, 1)) /* legs get heavy */ * (c.slow > 0 ? 0.7 : 1) * (c.boost > 0 ? 1.1 : 1); this.push(c, dx / m * v, -dy / m * v, dt, 30); c.face = null; if (c.act !== 'move' && !['juke', 'spin'].includes(c.act)) this.act(c, 'move');
      for (const p of this.men) {
        if (p === c || p.down > 0) continue; this.act2(p, 'move'); p.face = null;
        if (p.side === 'D') { this.go(p, c.x + (p.id % 5 - 2) * 2.4, c.y - 5, p.top * 0.9, dt); continue; }
        const g = gap(p, c), t = clamp(g / 12, 0, 1); this.go(p, c.x + c.vx * t, c.y + c.vy * t, p.spd * (p.role === 'OL' ? 0.95 : 1), dt);
        if (g < 1.1 && this.retT > 0.45) { /* a moment to get going: the receiver stands right there */
          if (c.dodge > 0) { const sharp = c.dodgeT < 0.2 + lv.green; this.dodges++; if (sharp) { this.perfects++; c.boost = 0.7; } p.down = 1.3; this.act(p, 'whiff', 0.42, Math.sign(p.x - c.x) || 1); this.emit(sharp ? 'perfect' : 'dodge', { p: c, d: p, x: c.x, y: c.y }); continue; }
          if (this.rng.chance(lv.kid ? 0.7 : 0.88)) { p.down = 9; this.act(p, 'wrap', 0.34); c.down = 9; this.act(c, 'fall', 0.42, 1); this.emit('tackle', { p: c, d: p, x: c.x, y: c.y, force: 7, down: true }); this.finish('int', { y: c.y, turnover: true, by: p }); return; }
          p.down = 1.2; this.act(p, 'whiff', 0.4, 1);
        }
      }
      if (c.y <= 0) this.finish('int', { y: 0, turnover: true, six: true }); else if (this.retT > 15) this.finish('int', { y: c.y, turnover: true });
    }
    dodge() {
      const c = this.carrier; if (c.dodge > 0 || c.cool > 0) return null; if (this.pips <= 0) { this.emit('gassed', { p: c }); return null; } this.pips--; c.dodge = 0.4 + this.lv.green; c.dodgeT = 0; c.cool = 0.5; const th = this.threat && this.threat.d;
      let side = this.pad.on && Math.abs(this.pad.x) > 0.3 ? -Math.sign(this.pad.x) : th ? -Math.sign(th.x - c.x) || 1 : this.rng.sign(); if (Math.abs(c.x + side * 3) > HALF - 0.6) side = -side; const style = this.rng.chance(0.5) ? 'juke' : 'spin'; this.act(c, style, 0.44, side); c.vx += side * 6; this.emit('move', { p: c, style }); return style;
    }

    /* ---------------- the rivals think for themselves ---------------- */
    think(dt) {
      if (this.phase === 'live' && !this.call.run && this.ball.state === 'held' && !this.pending) { if (this.eye) this.stare(dt); else this.read(dt); } else { this.eye = null; if (this.phase === 'run') { if (this.lv.kid) this.tire(); this.lane(dt); } else this.stick.on = false; }
    }
    /* Easy mode: nobody runs away for good. Past a dozen yards the runner's legs get heavy. */
    tire() { const c = this.carrier; if (c.fast === undefined) c.fast = c.spd; c.spd = c.fast * (1 - clamp((c.y - this.los - 11) / 26, 0, 0.42)); }
    /* is somebody about to get to him? The first time that happens he may freeze */
    get heat() { const q = this.qb, t = this.t; let near = 9; for (const d of this.men) if (d.side === 'D' && d.down <= 0 && !d.pair && gap(d, q) < 8) near = Math.min(near, this.ttc(d, q)); const hot = near < 0.62 && t > 0.7; if (hot && !this.felt) { this.felt = true; if (this.rng.chance(this.lv.freeze)) this.numb = t + 0.7; } return hot; }
    /* Their quarterback takes stock every so often and picks somebody who is open enough. The longer it takes and the closer the rush, the less picky he is. */
    read(dt) {
      this.look -= dt; if (this.look > 0) return; this.look = 0.14; const q = this.qb, lv = this.lv, t = this.t, need = this.first - this.los, r = this.rng, hot = this.heat; if (this.numb > t || (t < this.hold && !hot)) return;
      let best = null, bs = -9; for (const k in this.elig) { const p = this.elig[k]; if (p.job === 'stay' || p.down > 0 || p.pair || (p.late && t < p.late + 0.3)) continue; const m = this.meet(p), up = m.y - this.los; if (Math.abs(m.x) > 20 || m.y > 108.8 || (lv.kid && up > 17)) continue; const o = this.open(p), s = o * 2.4 + (up < 0 ? -0.3 : Math.min(up, 8) * 0.05 - Math.max(0, up - 8) * 0.12) + (up >= need ? 0.25 : 0) + r.gauss() * (0.55 - 0.3 * this.power); if (s > bs) { bs = s; best = p; } }
      const bar = lerp(2.3, 1.1, clamp((t - this.hold) / 2.4, 0, 1)) - (hot ? 0.95 : 0);
      if (best && bs > bar) { this.eye = { p: best, t: lv.look * (hot ? 0.35 : 1), T: lv.look, open: best.openT, x: best.x, y: best.y }; this.emit('look', { p: best }); return; } /* he looks before he throws, and that gives him away */
      if (t > 4.6 || (hot && t > this.hold && r.chance(0.16))) { if (r.chance(0.45)) { Object.assign(this.stick, { on: true, x: Math.sign(q.x || r.sign()) * 0.4, y: 1 }); } else { const s = Math.sign(q.x) || r.sign(); this.throwTo(s * 25, this.los + 6, { quick: true }); } }
    }
    stare(dt) {
      const e = this.eye, p = e.p, q = this.qb, hot = this.heat, m = this.meet(p); e.x = m.x; e.y = m.y; this.aiming = true; this.lookAngle = Math.atan2(m.x - q.x, m.y - q.y); const off = () => { this.eye = null; this.aiming = false; this.look = 0.12; };
      if (p.down > 0 || p.pair) { off(); return; } if (this.numb > this.t) return; e.t -= dt * (hot ? 2 : 1); if (e.t > 0) return;
      this.open(p); if (!e.again && !hot && p.openT < 0.2 && e.open > p.openT + 0.3 && this.rng.chance(this.lv.wits)) { off(); this.emit('pump', { p }); return; } /* somebody jumped in front of it: think again */
      this.eye = null; this.throwAt(p);
    }
    /* Their runner looks for the widest gap a little way ahead. */
    lane(dt) {
      this.look -= dt; if (this.look > 0) return; this.look = 0.14; const c = this.carrier, st = this.stick, was = st.on ? st.x : 0; let bs = -99, bx = 0;
      if (this.rng.chance(this.lv.wits)) for (let x = -1; x <= 1; x += 0.25) { const m = hyp(x * 1.12, 0.84), ux = x * 1.12 / m, uy = 0.84 / m; let s = -Math.abs(x) * 0.7 - Math.abs(x - was) * 0.35; for (const t of [0.35, 0.8]) { const px = c.x + ux * c.spd * t, py = c.y + uy * c.spd * t; if (Math.abs(px) > HALF - 1.2) s -= 4; let g = 8; for (const d of this.men) if (d.side === 'D' && d.down <= 0 && !d.pair) g = Math.min(g, hyp(d.x + d.vx * t * 0.5 - px, d.y + d.vy * t * 0.5 - py)); s += Math.min(g, 5) * (t < 0.5 ? 1 : 0.7); } if (s > bs) { bs = s; bx = x; } } else bx = was * 0.6;
      st.on = true; st.x = clamp(bx + this.rng.gauss() * 0.12, -1, 1); st.y = 0.1;
    }
  }

  QB.Stand = Stand; QB.GUARD = GUARD;
}
