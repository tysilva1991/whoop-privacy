/* One snap of football. Pure logic: no drawing and no sound.
   The view reads positions from `men` and `ball`; `events` say what just happened. */
{
  const { clamp, lerp, hyp, Rng } = QB;
  const HALF = QB.FIELD.half;
  const BEAT = 0.05, TRAIL = 16;            /* how often a runner's trail is noted, and how many notes are kept */
  const near2 = (a, b) => hyp(a.x - b.x, a.y - b.y);

  class Play {
    /* o: los, first, call, flip, level, form (see tune), skill, foe, def, wet, rng, carry (start as a kick return etc.) */
    constructor(o) {
      this.o = o; this.rng = o.rng || new Rng();
      this.los = o.los; this.first = o.first; this.call = o.call; this.flip = o.flip ? -1 : 1;
      this.lv = o.lv || QB.tune(o.level || 'pro', o.form);
      this.sk = Object.assign({ arm: 0, touch: 0, wheels: 0, vision: 0, line: 0, hands: 0, defense: 0 }, o.skill);
      this.foe = Object.assign({ rush: 4, back: 4, cover: 4, blitz: 0.2, zone: 0.4 }, o.foe);
      this.wet = o.wet || 0;
      this.phase = 'pre'; this.t = 0; this.events = []; this.men = []; this.pairs = [];
      this.stick = { x: 0, y: 0, on: false };
      this.maxPips = 2 + (this.lv.pips || 0) + (this.sk.wheels >= 2 ? 1 : 0) + (this.sk.wheels >= 4 ? 1 : 0); this.pips = this.maxPips;
      this.over = false; this.result = null; this.threat = null; this.carrier = null; this.pending = null; this.aiming = false;
      this.dodges = 0; this.perfects = 0; this.beat = 0; this.calm = 0; this.target = null; this.caughtAt = null; this.clutch = 0;
      this.reach = 47 + this.sk.arm * 4; /* longest throw in yards */
      this.ball = { x: 0, y: this.los - 0.2, z: 0.3, state: 'spot', t: 0, a: 0 };
      this.lineUp();
    }

    emit(type, data) { this.events.push(Object.assign({ type }, data)); }

    static pickDefense(rng, foe, down, toGo, toGoal, hail) {
      if (hail) return 'prevent';
      if (toGoal <= 4) return 'goal';
      if (rng.chance(foe.blitz + (down === 3 ? 0.07 : 0))) return rng.chance(0.3) ? 'zblitz' : 'blitz';
      if (rng.chance(foe.zone)) return 'three';
      return toGoal < 14 || rng.chance(0.25) ? 'robber' : 'man';
    }

    man(o) {
      const p = Object.assign({
        x: 0, y: 0, z: 0, vx: 0, vy: 0, h: 0, act: 'set2', actT: 0, actD: 0.6, actS: 1, face: null, spd: 8, acc: 14, bulk: 1, power: 0,
        mode: 'wait', down: 0, pair: null, lunge: null, dodge: 0, dodgeT: 0, cool: 0, ball: null, reach: null, boost: 0, slow: 0,
        leg: 0, path: null, react: 0, lag: 0.25, seed: this.men.length * 1.7 + 0.3, id: this.men.length, trail: [], arm: 1
      }, o);
      p.x0 = p.x; p.y0 = p.y;
      p.h = p.side === 'O' ? 0 : Math.PI;
      for (let i = 0; i < TRAIL; i++) p.trail.push(p.x, p.y, 0, 0);
      this.men.push(p);
      return p;
    }

    act(p, name, dur = 0.6, s = 1) { p.act = name; p.actT = 0; p.actD = dur; p.actS = s; }

    /* ---------------- before the snap ---------------- */
    lineUp() {
      const L = this.los, F = this.flip, r = this.rng, c = this.call, form = QB.FORMS[c.form], run = c.run, sk = this.sk;
      const lvl = this.lv, foe = this.foe, cast = this.o.cast || QB.MATES; /* cast: other people on offense, see defense.js */
      this.under = !!form.under;
      this.qb = this.man({ side: 'O', role: 'QB', slot: 'Q', x: 0, y: L - (this.under ? 1.75 : 5.2), spd: 7.4 + sk.wheels * 0.22, acc: 22, act: this.under ? 'set2' : 'gun', mode: 'qb', num: this.o.num === undefined ? 7 : this.o.num, name: 'Lucas', arm: this.o.lefty ? -1 : 1, bulk: 1.02 });
      this.line = [-2.3, 0, 2.3].map((x, i) => this.man(Object.assign({ side: 'O', role: 'OL', slot: 'L' + i, x, y: L - (i === 1 ? 0.75 : 1.05), spd: 6.2, acc: 13, bulk: 1.32, act: i === 1 ? 'hike' : 'set3', mode: 'line' }, (this.o.front || QB.LINE)[i])));
      this.elig = {};
      for (const k of ['X', 'Z', 'Y', 'B']) {
        const m = cast[k], pos = form[k];
        let x = pos[0] * F;
        const y = L + pos[1];
        if (run && run.who === k && k === 'X') x = -7.6 * F;
        const p = this.man({ side: 'O', role: k === 'B' ? 'RB' : k === 'Y' ? 'TE' : 'WR', slot: k, x, y, spd: m.spd, acc: m.acc, bulk: m.bulk, power: m.power, hands: Math.min(0.97, m.hands + sk.hands * 0.03), num: m.num, name: m.name, skin: m.skin, act: k === 'B' ? 'set2' : 'split', mode: 'wait', letter: m.letter, color: m.color });
        this.elig[k] = p;
        if (!run) this.setRoute(p, c.r[k]);
      }

      const spread = this.elig, sideY = Math.sign(spread.Y.x) || 1, def = this.def = this.o.def || 'man';
      const df = (o) => this.man(Object.assign({ side: 'D' }, o));
      const speed = lvl.spd;
      const front = [-3.5, 0.5 * sideY, 3.5].map((x, i) => df({ role: 'DL', slot: 'D' + i, x, y: L + 1.15, spd: (5.9 + foe.rush * 0.1) * speed, acc: 11, bulk: i === 1 ? 1.36 : 1.26, act: 'set3', mode: 'rush', num: [91, 99, 94][i], skill: foe.rush, lane: (i - 1) * 1.6 }));
      this.front = front;
      const lbS = (7.7 + foe.back * 0.085) * speed, dbS = (8.72 + foe.cover * 0.065) * speed;
      const blitz = def === 'blitz' || def === 'zblitz', creep = blitz && r.chance(0.7);
      const l1 = df({ role: 'LB', slot: 'W', x: -sideY * (blitz && creep ? 4.9 : 3.8), y: L + (creep ? 2.1 : 4.9), spd: lbS, acc: 14, bulk: 1.14, num: 54, skill: foe.back });
      const l2 = df({ role: 'LB', slot: 'M', x: sideY * clamp(Math.abs(spread.Y.x) * 0.74, 2.6, 5.6), y: L + 4.9, spd: lbS, acc: 14, bulk: 1.14, num: 52, skill: foe.back });
      const off = { man: 5.4, robber: 5.2, blitz: 3.6, zblitz: 7.2, three: 7.4, goal: 1.7, prevent: 13 }[def];
      const wide = p => ({ x: clamp(p.x * 0.97, -HALF + 2, HALF - 2), y: Math.min(L + off, 108) });
      const c1 = df(Object.assign({ role: 'CB', slot: 'C1', spd: dbS, acc: 16, num: 24, skill: foe.cover }, wide(spread.X)));
      const c2 = df(Object.assign({ role: 'CB', slot: 'C2', spd: dbS * 0.995, acc: 16, num: 21, skill: foe.cover }, wide(spread.Z)));
      const fs = df({ role: 'S', slot: 'F', x: r.range(-1.5, 1.5) + sideY, y: Math.min(L + (def === 'goal' ? 6 : def === 'prevent' ? 26 : def === 'blitz' ? 11 : def === 'robber' ? 11.5 : 14.5), 107), spd: dbS * 1.01, acc: 15, num: 31, skill: foe.cover });
      this.back = [l1, l2, c1, c2, fs];
      for (const d of this.back) { d.act = 'set2'; d.lag = (0.25 - d.skill * 0.013) * lvl.react * r.range(0.9, 1.15); d.cush = Math.max(0.4, d.y - L); }
      const mark = (d, p) => { d.mode = 'man'; d.mark = p; }, zone = (d, x, y, w, h, deep) => { d.mode = 'zone'; d.zone = { x, y: Math.min(y, 107.5), w, h, deep: !!deep }; };
      const sx = Math.sign(spread.X.x) || -1, sz = Math.sign(spread.Z.x) || 1;
      if (def === 'three' || def === 'zblitz') {
        zone(c1, sx * 12.5, L + 15, 8, 40, true); zone(c2, sz * 12.5, L + 15, 8, 40, true); zone(fs, 0, L + 17, 7.5, 40, true);
        if (def === 'three') { zone(l1, l1.x * 1.5, L + 7.5, 6.5, 6); zone(l2, l2.x * 1.25, L + 7.5, 6.5, 6); } else { l1.mode = 'rush'; l1.blitz = true; zone(l2, 0, L + 7.5, 8, 6); }
      } else if (def === 'prevent') {
        zone(c1, sx * 12, L + 27, 9, 60, true); zone(c2, sz * 12, L + 27, 9, 60, true); zone(fs, 0, L + 33, 9, 60, true); zone(l1, -7, L + 15, 9, 8); zone(l2, 7, L + 15, 9, 8);
        l1.y = l2.y = Math.min(L + 12, 106);
      } else {
        mark(c1, spread.X); mark(c2, spread.Z); mark(l2, spread.Y);
        if (def === 'blitz') { l1.mode = 'rush'; l1.blitz = true; fs.mode = 'man'; fs.mark = spread.B; fs.cush = 9; } else { mark(l1, spread.B); if (def === 'robber') zone(fs, 0, L + 9.5, 12, 6); else fs.mode = 'deep'; }
        if (def === 'goal') zone(fs, 0, Math.min(L + 7, 106), 12, 8);
      }
      if (blitz && !creep) l1.disguised = true;
      if (blitz && lvl.tug && !run && !c.screen) { const b = this.elig.B; b.job = 'stay'; b.path = null; } /* Tugboat stays home to block */
    }

    setRoute(p, name) {
      const R = QB.ROUTES[name], s = Math.sign(p.x) || 1, L = this.los;
      p.route = name;
      if (R.block) { p.path = null; p.job = 'stay'; return; }
      p.stop = !!R.stop; p.late = R.late || 0; p.leg = 0; p.job = 'route';
      p.path = R.pts.map(([dx, dy]) => [clamp(p.x + dx * s, -HALF + 1, HALF - 1), Math.min(p.y + dy, 108.4)]);
      if (name === 'screen') p.path = [[clamp(s * 9.2, -15, 15), L - 1.6]];
    }

    /* ---------------- snap ---------------- */
    snap() {
      if (this.phase !== 'pre') return;
      this.phase = 'live'; this.t = 0;
      const r = this.rng, run = this.call.run, lvl = this.lv, sk = this.sk;
      this.emit('snap');
      const b = this.ball; b.state = 'snap'; b.t = 0; b.T = this.under ? 0.1 : 0.24; b.x0 = 0; b.y0 = this.los - 0.3;
      const hold = 5.5 * (1 + 0.075 * sk.line) * (1.24 - 0.045 * this.foe.rush) * lvl.shed;
      for (const d of this.front) d.hold = Math.max(lvl.rest || 0.9, hold * Math.pow(-Math.log(r.range(0.02, 0.995)), 1 / 3));
      if (this.call.screen) for (const d of this.front) d.hold = r.range(0.75, 1.15) * (lvl.kid ? 1.8 : 1) + (lvl.screen || 0);
      for (const p of this.men) if (p.act !== 'gun') this.act(p, 'move');
      this.act(this.qb, 'gun');
      for (const d of this.back) d.react = r.range(0.42, 0.75) * lvl.react * (1.2 - d.skill * 0.04) * (run && run.wide ? 1.15 : 1);
      if (run) { for (const d of this.front) d.hold = Math.max(0.8, (1.5 + r.range(0, 1.9)) * (1 + 0.08 * sk.line) * (1.2 - 0.04 * this.foe.rush) * Math.min(lvl.shed, 1.5)); }
      if (run) for (const d of this.back) if (d.role === 'LB' && Math.sign(d.x) !== Math.sign(run.lane * this.flip || 1)) d.react += 0.34;
      if (run && run.who === 'X' && !this.turned) for (const d of this.back) d.react += 0.55; /* the fake to Tugboat holds them */
      if (run && run.who === 'Q') this.runner = this.qb;
      else if (run) this.runner = this.elig[run.who];
    }

    /* ---------------- each moment ---------------- */
    step(dt) {
      for (const p of this.men) { p.actT += dt; this.settle(p, dt); }
      if (this.phase === 'pre') { this.ball.x = 0; this.ball.y = this.los - 0.3; return; }
      this.t += dt;
      if (this.calm > 0) this.calm -= dt;
      this.note(dt);
      if (this.over) { this.wind(dt); this.move(dt); this.moveBall(dt); return; }
      this.moveBall(dt);
      if (this.over) return;
      if (this.phase === 'live') this.live(dt);
      else if (this.phase === 'air') this.air(dt);
      else if (this.phase === 'run') this.run(dt);
      else if (this.phase === 'ret') this.ret(dt);
      if (!this.over) this.contact(dt);
      this.move(dt);
      if (!this.over) this.bounds();
      this.watch();
    }

    /* timers on a body: getting up, dodging, tiring */
    settle(p, dt) {
      if (p.down > 0) {
        p.down -= dt;
        if (p.act === 'fall' || p.act === 'whiff' || p.act === 'dive' || p.act === 'wrap') { if (p.actT >= p.actD) { const s = p.act === 'fall' ? p.actS : 1; this.act(p, 'down', 1, s); } }
        if (p.act === 'down' && p.down < 0.34 && !this.over) this.act(p, 'up', 0.34);
        if (p.down <= 0) { p.down = 0; this.act(p, 'move'); }
      } else if (['stiff', 'truck', 'juke', 'spin', 'hurdle'].includes(p.act) && p.actT >= p.actD) this.act(p, 'move');
      if (p.act === 'throw' && p.actT >= p.actD) this.act(p, 'move');
      if (p.dodge > 0) { p.dodge -= dt; p.dodgeT += dt; }
      if (p.cool > 0) p.cool -= dt;
      if (p.boost > 0) p.boost -= dt;
      if (p.slow > 0) p.slow -= dt;
      p.z = p.act === 'hurdle' ? Math.sin(clamp(p.actT / p.actD, 0, 1) * Math.PI) * 1.5 : p.act === 'dive' && p.jump ? Math.sin(clamp(p.actT / p.actD, 0, 1) * Math.PI) * p.jump : p.act === 'reach' && p.jump ? Math.sin(clamp(p.actT / 0.4, 0, 1) * Math.PI) * p.jump : 0;
    }

    note(dt) {
      this.beat += dt;
      while (this.beat >= BEAT) {
        this.beat -= BEAT;
        for (const p of this.men) { const q = p.trail; q.unshift(p.x, p.y, p.vx, p.vy); q.length = TRAIL * 4; }
      }
    }

    push(p, vx, vy, dt, acc) {
      const ax = vx - p.vx, ay = vy - p.vy, a = hyp(ax, ay), m = (acc || p.acc) * dt;
      if (a > m && a > 0) { p.vx += ax / a * m; p.vy += ay / a * m; } else { p.vx = vx; p.vy = vy; }
    }
    go(p, tx, ty, spd, dt, acc) {
      const dx = tx - p.x, dy = ty - p.y, d = hyp(dx, dy), want = Math.min(spd, d * 5.5);
      if (d > 0.02) this.push(p, dx / d * want, dy / d * want, dt, acc); else this.push(p, 0, 0, dt, acc);
    }

    move(dt) {
      const men = this.men;
      for (const p of men) {
        if (p.down > 0) { const k = Math.exp(-5.5 * dt); p.vx *= k; p.vy *= k; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        const sp = hyp(p.vx, p.vy);
        let want = p.h;
        if (p.face !== null) want = p.face; else if (sp > 0.9) want = Math.atan2(p.vx, p.vy);
        if (p.down <= 0 || p.act === 'lunge') p.h = QB.dampAngle(p.h, want, p === this.carrier ? 16 : 11, dt);
        p.y = clamp(p.y, -14, 114); p.x = clamp(p.x, -HALF - 4.5, HALF + 4.5);
      }
      /* bodies do not overlap */
      for (let i = 0; i < men.length; i++) for (let j = i + 1; j < men.length; j++) {
        const a = men[i], b = men[j];
        if (a.down > 0 || b.down > 0 || a.lunge || b.lunge || a.dodge > 0 || b.dodge > 0) continue;
        const dx = b.x - a.x, dy = b.y - a.y; if (dx > 0.9 || dx < -0.9 || dy > 0.9 || dy < -0.9) continue;
        const d = hyp(dx, dy) || 0.01, gap = 0.82 - d; if (gap <= 0) continue;
        const ka = a === this.carrier || a === this.qb ? 0.15 : 0.5, kb = b === this.carrier || b === this.qb ? 0.15 : 0.5;
        a.x -= dx / d * gap * ka; a.y -= dy / d * gap * ka; b.x += dx / d * gap * kb; b.y += dy / d * gap * kb;
      }
    }

    /* ---- pocket ---- */
    live(dt) {
      const q = this.qb, run = this.call.run;
      if (this.ball.state === 'snap') { this.lineWork(dt); this.routes(dt); this.cover(dt); return; }
      if (run && this.runner) {
        this.handoff(dt); this.lineWork(dt); this.runBlocks(dt); this.fit(dt);
        return;
      }
      /* Lucas: thumbstick if used, otherwise a natural drop and a little pocket sense */
      const s = this.stick, top = q.spd * (this.aiming ? 0.62 : 0.94);
      q.face = this.lookAngle !== undefined && this.aiming ? this.lookAngle : 0;
      if (q.act !== 'throw') {
        if (s.on && hyp(s.x, s.y) > 0.12) { this.push(q, s.x * top, s.y * top, dt); q.free = true; } else if (!q.free) {
          let ax = 0, ay = 0;
          for (const d of this.men) if (d.side === 'D' && !d.pair && d.down <= 0) { const g = near2(d, q); if (g < 4.2) { ax += (q.x - d.x) / g * (4.2 - g); ay += (q.y - d.y) / g * (4.2 - g) * 0.5; } }
          const drop = this.los - (this.under ? 6.4 : 7.2);
          if (Math.abs(ax) + Math.abs(ay) > 0.2) this.push(q, clamp(ax * 1.6, -3.4, 3.4), clamp(ay * 1.4, -2, 2.4), dt);
          else this.go(q, clamp(q.x, -3, 3), drop, 4.6, dt);
        } else this.push(q, 0, 0, dt, 26);
      }
      const busy = q.actT < q.actD && ['throw', 'spin', 'juke', 'stiff', 'truck', 'hurdle'].includes(q.act);
      if (!busy) this.act2(q, this.aiming ? 'aim' : 'move');
      if (this.pending) { this.pending.t -= dt; if (this.pending.t <= 0) this.release(); }
      if (this.phase !== 'live') return;
      this.lineWork(dt); this.routes(dt); this.cover(dt);
      if (q.y > this.los + 0.25 && !this.pending) this.tuck();
    }

    /* switch pose only if it is a different one, so its clock keeps running */
    act2(p, name, d) { if (p.act !== name) this.act(p, name, d); }

    tuck() {
      this.phase = 'run'; this.carrier = this.qb; this.qb.ball = 'carry'; this.qb.face = null; this.aiming = false; this.scramble = true;
      this.act(this.qb, 'move'); this.emit('scramble');
      for (const p of Object.values(this.elig)) p.mode = 'lead';
    }

    handoff(dt) {
      const q = this.qb, c = this.runner, run = this.call.run, F = this.flip, L = this.los;
      if (c === q) {
        q.ball = 'carry'; q.face = null; this.carrier = q; this.phase = 'run'; this.designed = true; this.emit('handoff', { p: q });
        return;
      }
      q.ball = 'hold';
      if (run.who === 'X') {
        this.go(c, 1.5 * F, L - 4.4, c.spd, dt, 24); this.go(q, 0.4 * F, L - 5.4, 3, dt);
        if (near2(c, q) < 1.9 || this.t > 1.5) this.give(c);
        return;
      }
      const lane = run.lane * F * (run.wide ? 0.7 : 0.6);
      if (run.wide) { this.go(c, c.x0 + lane, L - 5.8, c.spd * 0.92, dt); this.go(q, 1.2 * F, L - 4.4, 5, dt); if (this.t > 0.42) this.give(c, 0.26); } else {
        this.go(c, lane * 0.5, L - 1.6, c.spd * 0.95, dt, 20); this.go(q, -0.9 * F, L - 3.6, 5.4, dt); q.face = 2.4 * F; if (this.t > 0.5 && c.y > q.y - 1.2) this.give(c);
        if (this.t > 1) this.give(c);
      }
    }

    give(c, toss) {
      const q = this.qb; q.ball = null; q.face = null;
      this.carrier = c; this.phase = 'run'; c.mode = 'carry'; this.act(c, 'move'); this.designed = true;
      if (toss) { const b = this.ball; Object.assign(b, { state: 'toss', t: 0, T: toss, x0: q.x, y0: q.y, z0: 1.7, H: 0.5, to: c }); } else { c.ball = 'carry'; this.ball.state = 'held'; }
      q.mode = 'fake';
      this.emit('handoff', { p: c });
    }

    /* ---- the trenches ---- */
    lineWork(dt) {
      const q = this.carrier || this.qb, L = this.los, isRun = !!this.call.run || this.phase === 'run', screen = this.call.screen && this.t > 0.85 + (this.lv.screen || 0);
      const free = [];
      for (const d of this.men) if (d.side === 'D' && d.mode === 'rush' && !d.pair && d.down <= 0) free.push(d);
      this.line.forEach((o, i) => {
        if (o.beat > 0) { o.beat -= dt; if (!o.pair) { this.go(o, lerp(o.x, q.x, 0.3), lerp(o.y, q.y, 0.3), 3, dt); return; } }
        if (o.down > 0 || o.pair) return;
        if (screen && i !== (this.flip > 0 ? 0 : 2)) { o.mode = 'lead'; this.lead(o, dt); return; }
        o.face = null;
        let best = null, bd = 9;
        for (const d of free) { if (d.pair) continue; const g = near2(o, d) + (d === this.front[i] ? -2 : 0); if (g < bd && (d.y > q.y - 1 || g < 2.4)) { bd = g; best = d; } }
        if (isRun && !best) { this.lead(o, dt); return; }
        if (best && bd < (isRun ? 6 : 4.4)) {
          const k = isRun ? 0.9 : 0.62, tx = lerp(q.x, best.x, k), ty = lerp(q.y, best.y, k);
          this.go(o, tx, isRun ? best.y - 0.4 : Math.min(ty, L - 0.4), o.spd, dt); o.face = Math.atan2(best.x - o.x, best.y - o.y);
          if (near2(o, best) < 1.2) { this.engage(o, best, best === this.front[i] && !best.won ? best.hold : this.rng.range(0.6, 1.5)); }
        } else { this.go(o, o.x0 * 1.1, L - 2.6, 4, dt); o.face = 0; }
      });
      const back = this.elig.B;
      if (back.job === 'stay' && !back.pair && back.down <= 0 && this.phase !== 'run') {
        let best = null, bd = 7; for (const d of free) if (!d.pair) { const g = near2(d, q); if (g < bd) { bd = g; best = d; } }
        if (best) { this.go(back, lerp(q.x, best.x, 0.55), lerp(q.y, best.y, 0.55), back.spd * 0.8, dt); back.face = Math.atan2(best.x - back.x, best.y - back.y); if (near2(back, best) < 1.15) this.engage(back, best, this.rng.range(1, 2.4)); } else { this.go(back, back.x0, back.y0, 3, dt); back.face = 0; }
      }
      /* locked pairs lean toward whoever is winning */
      for (let i = this.pairs.length - 1; i >= 0; i--) {
        const p = this.pairs[i], { o, d } = p; p.t += dt;
        if (o.down > 0 || d.down > 0 || p.t > p.hold) {
          o.pair = d.pair = null; this.pairs.splice(i, 1);
          if (p.t > p.hold && d.down <= 0) { d.fresh = 0; d.won = true; o.beat = this.rng.range(1, 1.6); this.emit('shed', { d }); this.act(o, 'move'); this.act(d, 'move'); }
          continue;
        }
        const dx = q.x - d.x, dy = q.y - d.y, g = hyp(dx, dy) || 1;
        let vx, vy;
        if (this.phase === 'run' && this.carrier && this.carrier.y > d.y + 1.6) p.hold = Math.min(p.hold, p.t + 0.3);
        if (p.run) {
          const lane = this.carrier ? this.carrier.x : (this.call.run ? this.call.run.lane * this.flip : 0), away = Math.sign(d.x - lane) || 1;
          vx = away * 0.75; vy = (0.9 + this.sk.line * 0.12 - this.foe.rush * 0.07) * clamp(1.2 - p.t * 0.5, -0.4, 1);
        } else {
          const lean = 0.5 + this.foe.rush * 0.05 - this.sk.line * 0.05, wob = Math.sin(p.t * 5 + d.id) * 0.5;
          vx = dx / g * lean + wob + Math.sign(d.x0) * (Math.abs(d.x0) > 2 ? 0.35 * Math.max(0, 1 - p.t) : 0); vy = dy / g * lean * 1.1;
        }
        this.push(d, vx, vy, dt, 9);
        const a = Math.atan2(q.x - d.x, q.y - d.y), ox = d.x + Math.sin(a) * 1.02, oy = d.y + Math.cos(a) * 1.02;
        this.go(o, p.run ? d.x + (o.x - d.x) * 0.9 : ox, p.run ? d.y - 0.95 : oy, 6.5, dt, 26);
        o.face = Math.atan2(d.x - o.x, d.y - o.y); d.face = o.face + Math.PI;
        this.act2(o, 'block'); this.act2(d, 'block');
      }
      /* free rushers hunt */
      for (const d of this.men) if (d.side === 'D' && d.mode === 'rush' && !d.pair && d.down <= 0 && this.phase !== 'run' && !d.hand) {
        d.face = null; this.act2(d, d.lunge ? 'lunge' : 'move');
        if (d.lunge) continue;
        if (d.fresh !== undefined && d.fresh < 0.18) { d.fresh += dt; this.push(d, 0, -1.5, dt); continue; }
        if (this.t < 0.12 && d.role === 'LB') continue;
        const lead2 = clamp(near2(d, q) / 9, 0, 0.5), wide = d.y > L + 0.4 ? (d.lane || 0) * 0.7 + (d.blitz ? Math.sign(d.x) * 0.9 : 0) : 0;
        this.go(d, q.x + q.vx * lead2 + wide, q.y + q.vy * lead2, d.spd * (this.lv.chase || 1) * (this.turned ? 1 : 1 - this.sk.line * 0.035), dt);
      }
    }

    engage(o, d, hold, run) { const p = { o, d, t: 0, hold, run: run !== undefined ? run : !!this.call.run || this.phase === 'run' }; o.pair = d.pair = p; d.lunge = null; this.pairs.push(p); this.emit('bump', { x: d.x, y: d.y }); }

    /* ---- receivers ---- */
    routes(dt) {
      for (const k in this.elig) {
        const p = this.elig[k];
        if (p.down > 0 || p.pair || p.job === 'stay' || p.mode === 'ball') continue;
        p.face = null; this.act2(p, 'move');
        if (p.late && this.t < p.late) { this.go(p, p.x0 * 0.9, p.y0 + 0.3, 2, dt); continue; }
        if (p.path && p.leg < p.path.length) {
          const [tx, ty] = p.path[p.leg], g = hyp(tx - p.x, ty - p.y), last = p.leg === p.path.length - 1;
          const cut = p.slow > 0 ? 0.7 : 1;
          const settle = p.stop && last;
          const dx = (tx - p.x) / (g || 1), dy = (ty - p.y) / (g || 1), want = settle ? Math.min(p.spd, g * 4) : p.spd * cut;
          this.push(p, dx * want, dy * want, dt);
          if (g < (settle ? 0.35 : 0.9)) { p.leg++; if (!last) { p.slow = 0.16; } }
        } else if (p.stop && (p.hang = (p.hang || 0) + dt) < 1.5) {
          this.go(p, p.x, p.y, 0.5, dt); p.face = Math.atan2(this.qb.x - p.x, this.qb.y - p.y);
        } else this.improvise(p, dt);
      }
    }

    improvise(p, dt) {
      p.think = (p.think || 0) - dt;
      if (p.think <= 0 || !p.spot) {
        p.think = this.rng.range(0.4, 0.7);
        let best = -99, spot = null;
        for (let i = 0; i < 9; i++) {
          const a = this.rng.range(0, 6.28), r = this.rng.range(3, 9), x = clamp(p.x + Math.cos(a) * r, -HALF + 1.4, HALF - 1.4), y = clamp(p.y + Math.sin(a) * r, this.los + 2, 108);
          let gap = 9; for (const d of this.men) if (d.side === 'D' && d.down <= 0) gap = Math.min(gap, hyp(d.x - x, d.y - y));
          for (const k in this.elig) { const e = this.elig[k]; if (e !== p) gap = Math.min(gap, hyp(e.x - x, e.y - y) * 0.8); }
          const s = gap + (y - this.los) * 0.05 + Math.sign(this.qb.x) * x * 0.04 * Math.min(1, Math.abs(this.qb.x) / 4) - r * 0.08;
          if (s > best) { best = s; spot = [x, y]; }
        }
        p.spot = spot;
      }
      this.go(p, p.spot[0], p.spot[1], p.spd * 0.88, dt);
    }

    /* Where will this receiver be in T seconds if nothing changes? */
    ahead(p, T) {
      if (p.job === 'stay') return { x: p.x, y: p.y };
      let v = hyp(p.vx, p.vy), x = p.x, y = p.y, t = T;
      if (p.late && this.t < p.late) t = Math.max(0, t - (p.late - this.t));
      const ramp = Math.min(t, Math.max(0, (p.spd - v) / (p.acc * 0.8)));
      let run = v * ramp + 0.5 * p.acc * 0.8 * ramp * ramp + p.spd * Math.max(0, t - ramp);
      let leg = p.leg;
      if (p.path && leg < p.path.length) {
        while (run > 0 && leg < p.path.length) {
          const [tx, ty] = p.path[leg], g = hyp(tx - x, ty - y);
          if (g > run) { x += (tx - x) / g * run; y += (ty - y) / g * run; run = 0; } else { x = tx; y = ty; run -= g + 0.7; leg++; }
        }
        return { x, y };
      }
      if (p.stop && (p.hang || 0) < 1.5) return { x, y };
      if (p.spot) { const g = hyp(p.spot[0] - x, p.spot[1] - y) || 1, m = Math.min(g, run * 0.88); return { x: x + (p.spot[0] - x) / g * m, y: y + (p.spot[1] - y) / g * m }; }
      return { x, y };
    }

    /* ---- coverage ---- */
    cover(dt) {
      const L = this.los, q = this.qb;
      for (const d of this.back) {
        if (d.mode === 'rush' || d.down > 0 || d.pair || d.lunge || d.hand) continue;
        this.act2(d, 'move');
        if (d.mode === 'man' && d.mark) {
          const r = d.mark, i = clamp(Math.round(d.lag / BEAT), 0, TRAIL - 1) * 4, q2 = r.trail;
          const px = q2[i] + q2[i + 2] * d.lag * 0.85, py = q2[i + 1] + q2[i + 3] * d.lag * 0.85;
          if (r.job === 'stay') { this.go(d, clamp(q.x, -5, 5), L + 5, d.spd * 0.6, dt); d.face = Math.PI; continue; }
          const used = Math.max(0, r.y - r.y0), cush = Math.max(0.45, d.cush * (1 - used / (d.cush * 1.7 + 1)));
          const inside = -Math.sign(r.x) * 0.65;
          this.go(d, px + inside, Math.min(Math.max(py + cush, L + 0.6), 108.6), d.spd, dt);
          d.face = used < 5 && d.y > r.y + 1 ? Math.atan2(r.x - d.x, r.y - d.y) : null;
        } else if (d.mode === 'zone') {
          const z = d.zone; let tx = z.x, ty = z.y, best = null, bs = 99;
          for (const k in this.elig) { const r = this.elig[k]; if (r.job === 'stay') continue; const ex = Math.abs(r.x - z.x), ey = Math.abs(r.y - z.y); if (ex < z.w && (z.deep ? r.y > L + 6 : ey < z.h)) { const s = ex + (z.deep ? -(r.y - L) * 0.5 : ey); if (s < bs) { bs = s; best = r; } } }
          if (best) { tx = lerp(z.x, best.x + best.vx * 0.12, z.deep ? 0.72 : 0.68); ty = z.deep ? Math.max(z.y - 2, best.y + 2.8) : lerp(z.y, best.y + 0.8, 0.6); } else if (z.deep) ty = z.y - 2;
          this.go(d, tx, Math.min(ty, 108.4), d.spd * (z.deep ? 0.97 : 0.9), dt);
          d.face = z.deep && best && best.y > d.y - 3 ? null : Math.atan2(q.x - d.x, q.y - d.y);
        } else if (d.mode === 'deep') {
          let deep = L + 12, sx = 0, n = 0;
          for (const k in this.elig) { const r = this.elig[k]; if (r.job === 'stay') continue; if (r.y > L + 10) { sx += r.x * (r.y - L); n += r.y - L; } deep = Math.max(deep, r.y + 4.4); }
          this.go(d, n ? sx / n * 0.62 : 0, Math.min(deep, 108), d.spd * 0.95, dt); d.face = Math.atan2(q.x - d.x, q.y - d.y);
        }
      }
    }

    /* ---- throwing ---- */
    flight(d, rocket) { return (0.24 + d / (25 + this.sk.arm * 1.3)) * (rocket ? 0.6 : 1); }
    height(d, rocket) { return (0.8 + 0.035 * d + 0.0024 * d * d) * (rocket ? 0.42 : 1); }

    /* Blockers: get in front of the ball carrier and hit somebody. */
    lead(p2, dt) {
      const c = this.carrier; if (!c) { this.push(p2, 0, 0, dt); return; }
      if (p2.down > 0 || p2.pair) return;
      let best = null, bs = 11;
      for (const d of this.men) {
        if (d.side !== 'D' || d.down > 0 || d.pair || d.lunge || d.claimed === p2.id + 1000) continue;
        const ahead = d.y - c.y; if (ahead < -0.4) continue;
        const g = near2(d, p2), s = g + near2(d, c) * 0.5 + (d.claimed !== undefined && d.claimed !== p2.id ? 3 : 0);
        if (g < 9 && s < bs) { bs = s; best = d; }
      }
      p2.face = null; this.act2(p2, 'move');
      if (best) {
        best.claimed = p2.id;
        const t = clamp(near2(best, p2) / 12, 0, 0.5);
        this.go(p2, lerp(best.x + best.vx * t, c.x, 0.18), lerp(best.y + best.vy * t, c.y, 0.18), p2.spd * 0.97, dt);
        if (near2(best, p2) < 1.15) this.engage(p2, best, this.rng.range(0.7, 1.7) * (p2.bulk > 1.1 ? 1.25 : 1) * (1 + this.sk.line * 0.05), true);
      } else this.go(p2, lerp(p2.x, c.x, 0.3), c.y + 4, p2.spd * 0.9, dt);
    }

    /* Best spot to hit a receiver in stride. */
    meet(p, rocket) {
      const q = this.qb; let T = this.flight(near2(p, q), rocket), at = null;
      for (let i = 0; i < 4; i++) { at = this.ahead(p, T + 0.12); T = this.flight(hyp(at.x - q.x, at.y - q.y), rocket); }
      at.T = T; return at;
    }

    /* How open will this receiver be when the ball gets there? 0 blanketed, 1 all alone. */
    open(p) {
      const m = this.meet(p), t = Math.max(0, m.T - 0.25); let gap = 9;
      for (const d of this.men) {
        if (d.side !== 'D' || d.down > 0 || d.pair || d.role === 'DL') continue;
        const k = Math.min(t, 0.4); gap = Math.min(gap, hyp(d.x + d.vx * k - m.x, d.y + d.vy * k - m.y) - d.spd * t * 0.17);
      }
      p.openT = clamp((gap - 0.7) / 3.2, 0, 1); p.openness = p.openness === undefined ? p.openT : lerp(p.openness, p.openT, 0.35);
      return p.openness;
    }

    /* Easy mode: who should glow? The most open teammate, with some patience so the glow does not flicker. */
    suggest(now) {
      let best = null, bs = -9; for (const k in this.elig) { const p = this.elig[k]; if (p.job === 'stay' || p.down > 0 || p.pair) continue; const m = this.meet(p), up = m.y - this.los, s = (p.openness || 0) * 2.2 + clamp(up / 10, -0.6, 0.8) - Math.max(0, up - 12) * 0.06 + (p === this.best ? 0.35 : 0) - (Math.abs(m.x) > 20.4 ? 2 : 0); if (s > bs) { bs = s; best = p; } }
      this.best = best && (now || (this.t > 0.6 && (best.openness > 0.2 || this.t > 1.6))) ? best : null;
    }

    /* What would happen if Lucas let go now, aiming at (x, y)? Used for the arc on screen and for the throw itself. */
    plan(x, y, rocket) {
      const q = this.qb; let dx = x - q.x, dy = y - q.y, d = hyp(dx, dy);
      const far = this.reach + (rocket ? 14 : 0);
      if (d > far) { dx *= far / d; dy *= far / d; d = far; }
      let tx = q.x + dx, ty = Math.min(q.y + dy, 109.2), lock = null, bd = this.lv.lock || 2.6 + this.lv.assist * 1.7, at = null, ox = 0, oy = 0;
      /* Pointing anywhere between a receiver and the spot they are running to counts as pointing at them. */
      for (const k in this.elig) {
        const p = this.elig[k]; if (p.job === 'stay' || p.down > 0 || p.pair) continue;
        const m = this.meet(p, rocket), vx = m.x - p.x, vy = m.y - p.y, t = this.lv.assist < 0.3 ? 1 : clamp(((tx - p.x) * vx + (ty - p.y) * vy) / (vx * vx + vy * vy || 1), 0, 1);
        const ex = tx - (p.x + vx * t), ey = ty - (p.y + vy * t), g = hyp(ex, ey);
        if (g < bd && Math.abs(m.x) < HALF) { bd = g; lock = p; at = m; ox = ex; oy = ey; }
      }
      if (lock) { const a = 1 - this.lv.assist; tx = at.x + ox * a; ty = Math.min(at.y + oy * a, 109.2); }
      d = hyp(tx - q.x, ty - q.y);
      return { x: tx, y: ty, d, T: this.flight(d, rocket), H: this.height(d, rocket), lock, off: lock ? bd : null, rocket: !!rocket, short: d >= far - 0.2 };
    }

    /* Chance markers along the arc: where could a defender get a hand on it? */
    risk(pl) {
      const q = this.qb, out = [];
      for (const d of this.men) {
        if (d.side !== 'D' || d.down > 0 || d.role === 'DL') continue;
        for (let u = 0.12; u <= 1; u += 0.08) {
          const z = 2.7 + (1.9 - 2.7) * u + 4 * pl.H * u * (1 - u); if (z > 3.3 && u < 0.9) continue;
          const bx = lerp(q.x, pl.x, u), by = lerp(q.y, pl.y, u), t = Math.max(0, pl.T * u - 0.16);
          if (hyp(d.x + d.vx * Math.min(t, 0.4) - bx, d.y + d.vy * Math.min(t, 0.4) - by) < 0.9 + t * d.spd * 0.34) { out.push(u); break; }
        }
      }
      return out;
    }

    throwTo(x, y, o = {}) {
      if (this.phase !== 'live' || this.pending || this.over || !['held'].includes(this.ball.state) || this.call.run) return false;
      const pl = this.plan(x, y, o.rocket);
      pl.quick = !!o.quick; if (o.lock) pl.lock = o.lock;
      pl.t = 0.11; this.pending = pl; this.aiming = false;
      this.qb.face = Math.atan2(pl.x - this.qb.x, pl.y - this.qb.y);
      this.lookAngle = this.qb.face;
      this.act(this.qb, 'throw', 0.34);
      return true;
    }
    throwAt(p, o = {}) { const m = this.meet(p, o.rocket); return this.throwTo(m.x, m.y, Object.assign({ quick: true, lock: p }, o)); }

    release() {
      const q = this.qb, a = this.pending, r = this.rng; this.pending = null;
      let nearD = 9; for (const d of this.men) if (d.side === 'D' && d.down <= 0 && !d.pair) nearD = Math.min(nearD, near2(d, q));
      const cap = v => clamp(v, -1.9, 1.9);
      let s = (0.28 + a.d * 0.018) * (1 - this.sk.touch * 0.095) * (a.quick ? 1.14 : 1);
      s *= 1 + clamp(hyp(q.vx, q.vy) / 7, 0, 1) * 0.5 * (1 - this.sk.touch * 0.13);
      if (nearD < 2.4) s *= 1.3;
      s *= 1 + this.wet * 0.18; s *= this.lv.wob; if (a.rocket) s *= 0.35;
      const x = a.x + cap(r.gauss()) * s * 0.8, y = Math.min(a.y + cap(r.gauss()) * s, 111), d = hyp(x - q.x, y - q.y);
      const side = q.arm, b = this.ball;
      q.ball = null; q.face = this.lookAngle;
      Object.assign(b, { state: 'air', t: 0, T: this.flight(d, a.rocket), H: this.height(d, a.rocket), x0: q.x + 0.45 * side, y0: q.y + 0.4, z0: 2.7, x1: x, y1: y, z1: 1.9, rocket: a.rocket, d });
      this.phase = 'air'; this.thrown = { x, y, d, t: this.t };
      /* who goes for it */
      let best = null, bs = 99;
      for (const k in this.elig) { const p = this.elig[k]; if (p.job === 'stay' || p.down > 0 || p.pair) continue; const need = hyp(p.x - x, p.y - y) / (p.spd * 1.08), late = Math.max(0, need - b.T) * 9 + need * 0.12 + (p === a.lock ? -1.2 : 0); if (late < bs) { bs = late; best = p; } }
      this.target = best; if (best) { best.mode = 'ball'; best.face = null; }
      for (const d2 of this.men) if (d2.side === 'D') {
        d2.tried = false;
        if (d2.mode === 'rush') { d2.idle = true; continue; }
        const watching = d2.mode === 'zone' || d2.mode === 'deep';
        d2.react = r.range(0.16, 0.36) * this.lv.react * (1.28 - d2.skill * 0.05) * (watching ? 0.85 : 1.1) * (a.rocket ? 1.5 : 1);
        d2.goBall = hyp(d2.x - x, d2.y - y) / d2.spd < b.T + 0.42 || d2.mark === best;
      }
      this.emit('throw', { x, y, d, rocket: a.rocket, p: best });
    }

    air(dt) {
      const b = this.ball, q = this.qb, left = b.T - b.t;
      q.face = this.lookAngle; if (q.act !== 'throw') this.act2(q, 'move');
      if (this.stick.on) this.push(q, this.stick.x * 4, this.stick.y * 4, dt); else this.push(q, 0, 0, dt);
      this.lineWork(dt);
      for (const k in this.elig) {
        const p = this.elig[k];
        if (p === this.target) {
          const dx = b.x1 - p.x, dy = b.y1 - p.y, g = hyp(dx, dy), need = g / Math.max(0.05, left);
          if (p.act === 'dive') continue;
          const top = p.spd * 1.07 + this.sk.hands * 0.05;
          if (g > 0.15) this.push(p, dx / g * Math.min(top, need), dy / g * Math.min(top, need), dt, p.acc * 1.9); else this.push(p, 0, 0, dt);
          p.face = left < 0.5 || g < 0.6 ? Math.atan2(b.x - p.x, b.y - p.y) : null;
          if (left < 0.44) { p.reach = b; this.act2(p, 'reach'); p.jump = 0; }
          const gap = g - top * left; /* how far short a full sprint would come up */
          if (left < 0.26 && gap > 0.95 && gap < 2.6) { this.act(p, 'dive', 0.5); p.jump = 0.5; p.face = Math.atan2(dx, dy); const v = Math.min(10.5, g / Math.max(0.1, left)); p.vx = dx / g * v; p.vy = dy / g * v; p.laidOut = true; }
        }
      }
      const others = Object.values(this.elig).filter(p => p !== this.target);
      if (others.length) { const keep = this.elig; const sub = {}; for (const k in keep) if (keep[k] !== this.target) sub[k] = keep[k]; this.elig = sub; this.routes(dt); this.elig = keep; }
      for (const d of this.back) {
        if (d.down > 0 || d.pair || d.hand) continue;
        this.act2(d, 'move');
        if (d.react > 0) { d.react -= dt; if (d.mode !== 'rush') { const keep = this.back; this.back = [d]; this.cover(dt); this.back = keep; } continue; }
        d.face = null;
        const tgt = this.target;
        if (d.goBall) { const g = hyp(b.x1 - d.x, b.y1 - d.y); this.go(d, b.x1, b.y1 + (tgt && d.y > b.y1 ? 0.3 : 0), Math.min(d.spd * 1.03, Math.max(3, g / Math.max(0.08, left))), dt); if (left < 0.36 && g < 2) { d.reach = b; this.act2(d, 'reach'); } } else if (tgt) this.go(d, b.x1 + (d.x > b.x1 ? 1 : -1) * 0.6, b.y1 + 1.4, d.spd, dt);
      }
    }

    moveBall(dt) {
      const b = this.ball; b.t += dt;
      if (b.state === 'snap') {
        const q = this.qb, u = clamp(b.t / b.T, 0, 1);
        b.x = lerp(b.x0, q.x, u); b.y = lerp(b.y0, q.y + 0.3, u); b.z = lerp(0.6, 1.8, u);
        if (u >= 1) { b.state = 'held'; q.ball = 'hold'; this.act(q, 'move'); this.emit('gotit'); }
      } else if (b.state === 'toss') {
        const u = clamp(b.t / b.T, 0, 1), c = b.to; b.x = lerp(b.x0, c.x, u); b.y = lerp(b.y0, c.y, u); b.z = 1.7 + Math.sin(u * Math.PI) * b.H;
        if (u >= 1) { b.state = 'held'; c.ball = 'carry'; }
      } else if (b.state === 'air') {
        const u = clamp(b.t / b.T, 0, 1);
        b.px = b.x; b.py = b.y; b.pz = b.z;
        b.x = lerp(b.x0, b.x1, u); b.y = lerp(b.y0, b.y1, u); b.z = lerp(b.z0, b.z1, u) + 4 * b.H * u * (1 - u);
        if (!this.over) { if (u < 0.93) this.tips(u); if (b.state === 'air' && u >= 1) this.arrive(); }
      } else if (b.state === 'loose') {
        b.vz -= 21 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        if (b.z < 0.2) { b.z = 0.2; b.vz = Math.abs(b.vz) * 0.45; b.vx = b.vx * 0.6 + (this.rng.next() - 0.5) * 2; b.vy *= 0.6; if (Math.abs(b.vz) < 1.2) { b.vz = 0; b.vx *= 0.9; b.vy *= 0.9; } else this.emit('bounce', { x: b.x, y: b.y }); }
      } else if (this.carrier || this.qb.ball) { const c = this.carrier || this.qb; b.x = c.x; b.y = c.y; b.z = 1.6; }
    }

    /* A defender under the flight path gets one swipe at it. */
    tips(u) {
      const b = this.ball; if (b.z > 3.4 || b.rocket) return;
      for (const d of this.men) {
        if (d.side !== 'D' || d.tried || d.down > 0) continue;
        const reach = d.role === 'DL' ? 0.75 : 0.95; if (hyp(d.x - b.x, d.y - b.y) > reach || (d.pair && u > 0.2)) continue;
        d.tried = true;
        const back = d.mode === 'man' && d.role !== 'DL' && Math.cos(d.h - Math.atan2(this.qb.x - d.x, this.qb.y - d.y)) < 0;
        let p = d.role === 'DL' ? 0.05 : (0.24 + d.skill * 0.035) * (back ? 0.45 : 1) * this.lv.pick * (b.z > 2.8 ? 0.55 : 1);
        if (!this.rng.chance(p)) continue;
        if (d.role !== 'DL' && this.rng.chance(0.4 * this.lv.pick)) { this.pick(d); return; }
        this.act(d, 'reach'); d.reach = b; this.knock(d, 'bat'); return;
      }
    }

    knock(d, why) {
      const b = this.ball, r = this.rng;
      Object.assign(b, { state: 'loose', vx: r.range(-3.4, 3.4), vy: r.range(-1, 4.5), vz: r.range(3, 7) });
      this.emit(why === 'drop' ? 'drop' : 'bat', { x: b.x, y: b.y, z: b.z, p: d });
      this.finish('inc', { why, y: this.los, stop: true });
    }

    arrive() {
      const b = this.ball, r = this.rng, R = this.target, hands = R ? R.hands : 0;
      const dr = R ? hyp(R.x - b.x1, R.y - b.y1) : 99, dive = R && R.act === 'dive';
      const can = R && dr < (dive ? 1.75 : 1.2 + hands * 0.3) && R.down <= 0;
      const inside = Math.abs(b.x1) < HALF + 0.15 && b.y1 < 110.2;
      const ds = [];
      for (const d of this.men) if (d.side === 'D' && d.down <= 0 && !d.pair && !d.idle) { const g = hyp(d.x - b.x1, d.y - b.y1); if (g < 1.5 + d.skill * 0.02) ds.push([g, d]); }
      ds.sort((a, c) => a[0] - c[0]);
      const tap = this.clutch; /* 2 perfect, 1 good */
      if (can) {
        let p;
        if (!ds.length) p = 0.985 - this.wet * 0.035 - (dive ? 0.16 : 0) + hands * 0.01;
        else {
          p = 0.3 + hands * 0.42 + this.sk.hands * 0.025 + (this.turned ? 0 : this.sk.touch * 0.022) - ds[0][1].skill * 0.033 * this.lv.foe + clamp(ds[0][0] - dr, -1, 1) * 0.24 - (ds.length - 1) * 0.12 - (dive ? 0.12 : 0) - this.wet * 0.04;
          if (tap === 2) p += 0.26; else if (tap === 1) p += 0.12;
          if (b.rocket) p += 0.3;
        }
        p += this.lv.grab;
        if (r.chance(clamp(p, 0.05, 0.995))) {
          if (!inside) { this.loose(); this.emit('oob', { x: b.x1, y: b.y1 }); this.finish('inc', { why: 'oob', y: this.los, stop: true }); return; }
          this.snag(R, ds, dive, tap); return;
        }
        if (ds.length) {
          const d = ds[0][1], pi = (0.16 + d.skill * 0.02) * this.lv.pick * (ds[0][0] < dr ? 1.6 : 0.65) * (this.turned ? 1 : 1 - this.sk.touch * 0.08);
          if (inside && !b.rocket && r.chance(clamp(pi, 0, 0.6))) { this.pick(d); return; }
          this.act(d, 'reach'); this.knock(d, 'bat'); return;
        }
        this.knock(R, 'drop'); return;
      }
      if (ds.length && inside && !b.rocket) {
        const d = ds[0][1], pi = (0.4 + d.skill * 0.025 + (1 - ds[0][0]) * 0.18) * this.lv.pick;
        if (r.chance(clamp(pi, 0, 0.86))) { this.pick(d); return; }
        this.knock(d, 'bat'); return;
      }
      this.loose();
      this.finish('inc', { why: Math.abs(b.x1) > HALF - 0.5 ? 'away' : 'miss', y: this.los, stop: true });
    }

    loose() { const b = this.ball, k = 1 / b.T; Object.assign(b, { state: 'loose', vx: (b.x1 - b.x0) * k * 0.5, vy: (b.y1 - b.y0) * k * 0.5, vz: 2.4 }); this.emit('bounce', { x: b.x, y: b.y }); }

    snag(R, ds, dive, tap) {
      const b = this.ball, r = this.rng;
      b.state = 'held'; R.ball = 'carry'; R.mode = 'carry'; R.reach = null; R.face = null; R.jump = 0;
      this.carrier = R; this.phase = 'run'; this.caughtAt = { x: R.x, y: b.y1 }; this.calm = 0.35;
      for (const k in this.elig) if (this.elig[k] !== R) this.elig[k].mode = 'lead';
      this.qb.mode = 'watch';
      this.emit('catch', { p: R, x: b.x1, y: b.y1, contested: ds.length > 0, dive, d: b.d, rocket: b.rocket, tap });
      if (R.y >= 100 || (dive && b.y1 >= 100)) { this.finish('td', { y: 100 }); return; }
      if (dive) { R.down = 9; this.finish('tackle', { y: Math.max(b.y1, R.y), stop: false, dive: true }); return; }
      this.act(R, 'move'); R.boost = tap === 2 ? 1.1 : 0;
      let shaken = false;
      for (const [g, d] of ds) {
        if ((tap === 2 || b.rocket) && !shaken) { shaken = true; this.beaten(d, Math.sign(d.x - R.x) || 1, 0.85); continue; }
        if (g < 1.2 && !r.chance(R.power + 0.06 + (this.lv.tough || 0))) { this.tackle(d, R); return; }
        d.react = Math.max(d.react, 0.16);
      }
      for (const d of this.back) d.react = Math.max(d.react, 0.08);
    }

    pick(d) {
      const b = this.ball; b.state = 'held'; d.ball = 'carry'; d.reach = null; d.pair = null;
      this.carrier = d; this.phase = 'ret'; this.retT = 0; this.act(d, 'move'); d.face = null; this.pickY = d.y;
      this.emit('pick', { p: d, x: d.x, y: d.y });
      this.men.forEach(p => { if (p.pair) p.pair = null; }); this.pairs.length = 0;
      if (d.y > 100) { this.act(d, 'cheer'); this.finish('int', { y: 80, turnover: true, touchback: true }); }
    }

    /* ---- somebody has the ball and is running with it ---- */
    run(dt) {
      const c = this.carrier, s = this.stick;
      let dx = 0, dy = 1, k = 1;
      if (s.on && hyp(s.x, s.y) > 0.1) { dx = s.x * 1.12; dy = 0.74 + s.y * 0.66; if (s.y < -0.6 && Math.abs(s.x) < 0.5) k = 0.55; }
      const m = hyp(dx, dy) || 1, burst = c.boost > 0 ? 1.1 : 1, drag = c.slow > 0 ? 0.62 : 1;
      this.runT = (this.runT || 0) + dt;
      const gather = this.caughtAt && c.boost <= 0 ? lerp(0.66, 1, clamp(this.runT / 0.55, 0, 1)) : 1;
      const base = (c === this.qb ? c.spd * 1.07 : c.spd * 0.95) * gather * (1 - clamp(this.runT - 1.5, 0, 3.5) * 0.036);
      if (c.act !== 'dive') { this.push(c, dx / m * base * k * burst * drag, dy / m * base * k * burst * drag, dt, 30); if (c.act !== 'move' && !['stiff', 'truck', 'juke', 'spin', 'hurdle'].includes(c.act)) this.act(c, 'move'); }
      c.face = null;
      for (const p of this.men) if (p.side === 'O' && p !== c) {
        if (p.down > 0 || p.pair) continue;
        if (p === this.qb) { if (this.designed) this.go(p, p.x, p.y, 2, dt); else this.push(p, 0, 0, dt); p.face = null; continue; }
        if (p.role === 'OL' && !this.designed && !this.scramble && c.y > this.los + 8) { this.go(p, c.x * 0.4, c.y - 6, p.spd * 0.9, dt); this.act2(p, 'move'); p.face = null; continue; }
        if (this.call.run && p.role === 'WR' && this.t < 3) this.stalk(p, dt); else this.lead(p, dt);
      }
      this.keepPairs(dt);
      this.fit(dt);
    }

    stalk(p, dt) {
      let best = null, bd = 12; for (const d of this.back) if (d.down <= 0 && !d.pair) { const g = near2(p, d); if (g < bd) { bd = g; best = d; } }
      this.act2(p, 'move'); p.face = null;
      if (best) { this.go(p, best.x, best.y - 0.7, p.spd * 0.85, dt); if (bd < 1.15) this.engage(p, best, this.rng.range(0.9, 2.2), true); } else this.go(p, p.x, p.y + 3, 4, dt);
    }
    runBlocks(dt) { for (const k in this.elig) { const p = this.elig[k]; if (p === this.runner || p.down > 0 || p.pair) continue; if (p.role === 'WR') this.stalk(p, dt); else { const keep = this.carrier; this.carrier = this.runner; this.lead(p, dt); this.carrier = keep; } } }
    keepPairs(dt) { const keep = this.line; this.line = this.designed || this.scramble ? keep : []; const e = this.elig.B.job; if (this.phase === 'run') this.elig.B.job = null; this.lineWork(dt); this.elig.B.job = e; this.line = keep; }

    /* defenders read the run, then take an angle on the ball */
    fit(dt) {
      const c = this.carrier || this.runner; if (!c) return;
      for (const d of this.men) {
        if (d.side !== 'D' || d.down > 0 || d.pair) continue;
        if (d.lunge || d.hand) continue;
        d.face = null; this.act2(d, 'move');
        if (d.react > 0) { d.react -= dt; if (this.phase !== 'run' || this.t < 0.7) { this.go(d, d.x + (c.x - d.x) * 0.1, d.y, 2.5, dt); d.face = Math.atan2(c.x - d.x, c.y - d.y); } else this.push(d, d.vx * 0.9, d.vy * 0.9, dt); continue; }
        if (d.fresh !== undefined && d.fresh < 0.2) { d.fresh += dt; this.push(d, 0, 0, dt); continue; }
        const g = near2(d, c), smart = clamp(0.5 + d.skill * 0.05, 0.5, 0.95), t = clamp(g / (d.spd + 3), 0, 1.35) * smart;
        let tx = c.x + c.vx * t, ty = c.y + c.vy * t;
        if (d.role === 'S' && g > 7 && d.y > c.y) ty = Math.max(ty, c.y + 5); /* last man keeps his depth until it matters */
        if (d.y > c.y - 0.3 && g < 5.5 && c.vy > 2) { /* square up and mirror instead of flying past */
          const k = 0.24 * smart + 0.06, sx = c.x + c.vx * (k + g * 0.03), sy = c.y + Math.min(g * 0.45, 1.8) + c.vy * 0.05;
          this.go(d, clamp(sx, -HALF, HALF), sy, d.spd, dt, d.acc * 1.5); d.face = Math.atan2(c.x - d.x, c.y - d.y); continue;
        }
        const behind = c.y - d.y, chase = d.role !== 'DL' && behind > 0.5 ? 1 + clamp((this.runT || 0) - 0.8, 0, 2) * 0.085 : 1;
        this.go(d, clamp(tx, -HALF, HALF), ty, d.spd * chase, dt);
      }
    }

    /* time until a defender reaches the carrier on current paths */
    ttc(d, c) {
      const dx = c.x - d.x, dy = c.y - d.y, g = hyp(dx, dy) || 0.01, close = ((d.vx - c.vx) * dx + (d.vy - c.vy) * dy) / g;
      if (g < 1.05) return 0;
      return close > 0.6 ? (g - 1.05) / close : 9;
    }

    /* the nearest danger, for the ring on screen and the slow motion */
    watch() {
      const c = this.phase === 'run' ? this.carrier : this.phase === 'live' && !this.call.run ? this.qb : null;
      this.threat = null; if (!c || this.over) return;
      let best = 0.75;
      for (const d of this.men) {
        if (d.side !== 'D' || d.down > 0 || d.pair) continue;
        const t = this.ttc(d, c); if (t < best && near2(d, c) < 7) { best = t; this.threat = { d, t }; }
      }
    }

    contact(dt) {
      const c = this.phase === 'run' ? this.carrier : this.phase === 'live' && this.ball.state !== 'snap' && !this.call.run ? this.qb : null;
      if (this.phase === 'live' && this.call.run && this.runner) { /* blown up in the backfield */
        for (const d of this.men) if (d.side === 'D' && d !== this.me && d.down <= 0 && !d.pair && near2(d, this.runner) < 0.95 && this.ball.state === 'held' && this.t > 0.5) { this.carrier = this.runner; this.runner.ball = 'carry'; this.qb.ball = null; this.tackle(d, this.runner); return; }
        return;
      }
      if (!c) return;
      for (const d of this.men) {
        if (d.side !== 'D' || d.down > 0 || d.pair || d === this.me) continue;
        const g = near2(d, c), t = this.ttc(d, c);
        if (d.lunge) {
          const lg = d.lunge, v = hyp(lg.vx, lg.vy), hx = c.x + c.vx * 0.08 - d.x, hy = c.y + c.vy * 0.08 - d.y, hm = hyp(hx, hy) || 1, bend = 1 - Math.exp(-(3 + d.skill * 0.35) * dt);
          lg.vx = lerp(lg.vx, hx / hm * v, bend); lg.vy = lerp(lg.vy, hy / hm * v, bend);
          lg.t -= dt; d.vx = lg.vx; d.vy = lg.vy;
          if (g < 1.18) { this.hit(d, c); if (this.over) return; continue; }
          if (d.lunge.t <= 0) { d.lunge = null; d.down = 1.25; this.act(d, 'whiff', 0.4, 1); this.emit('whiff', { p: d }); }
          continue;
        }
        if (g < 1.0) { this.hit(d, c); if (this.over) return; continue; }
        if (this.calm <= 0.1 && ((g < 2.15 && t < 0.3) || (g < 1.62 && t > 0.3))) {
          const k = 0.16, tx = c.x + c.vx * k - d.x, ty = c.y + c.vy * k - d.y, m = hyp(tx, ty) || 1, v = d.spd * 1.1 + 1.4;
          d.lunge = { t: 0.32, vx: tx / m * v, vy: ty / m * v }; d.face = Math.atan2(tx, ty); this.act(d, 'lunge', 0.32); this.emit('lunge', { p: d });
        }
      }
    }

    hit(d, c) {
      const s = Math.sign(d.x - c.x) || 1;
      if (c.dodge > 0) {
        const sharp = c.dodgeT < 0.17 + (this.lv.window || 0);
        this.dodges++;
        if (sharp) { /* clean getaway: keeps the dodge, finds a burst, and anyone else in reach whiffs too */
          this.beaten(d, s); this.perfects++; if (!this.lv.kid) this.pips = Math.min(this.maxPips, this.pips + 1); /* the wide green window of Easy mode would never run out */ c.boost = 0.7;
          for (const e of this.men) if (e !== d && e.side === 'D' && !e.pair && e.down <= 0 && near2(e, c) < 1.7) this.beaten(e, Math.sign(e.x - c.x) || 1, 0.9);
        } else { this.beaten(d, s, 0.8); if (this.phase === 'run') c.slow = 0.6; } /* got away, but it cost some speed */
        c.dodge = Math.max(c.dodge, 0.12);
        this.emit(sharp ? 'perfect' : 'dodge', { p: c, d, x: c.x, y: c.y });
        return;
      }
      if (this.phase === 'run' && c !== this.qb && !c.bent && this.rng.chance(c.power + this.sk.hands * 0.012 + (this.lv.tough || 0))) {
        c.bent = true; this.beaten(d, s); c.slow = 0.45; this.act(c, 'truck', 0.4); this.emit('truck', { p: c, d, x: c.x, y: c.y }); return;
      }
      this.tackle(d, c);
    }

    beaten(d, s, secs = 1.1) { d.lunge = null; d.down = secs; d.pair = null; this.act(d, 'whiff', 0.42, s); d.vx = s * 3 + d.vx * 0.3; d.vy *= 0.35; }

    tackle(d, c) {
      const sack = c === this.qb && this.phase === 'live', fwd = clamp(c.vy / c.spd, 0, 1);
      const spot = sack ? c.y : c.y + (0.35 + 0.65 * fwd) * (c.power > 0.15 ? 1.5 : 1);
      d.lunge = null; d.down = 9; this.act(d, 'wrap', 0.34); d.vx = c.vx * 0.7 + d.vx * 0.3; d.vy = c.vy * 0.6 + d.vy * 0.3;
      c.down = 9; this.act(c, 'fall', 0.42, fwd > 0.3 || c.vy > 1 ? 1 : -1); c.vx = c.vx * 0.5 + d.vx * 0.35; c.vy = c.vy * 0.55 + d.vy * 0.3;
      this.emit('tackle', { p: c, d, x: c.x, y: c.y, sack, force: hyp(d.vx - c.vx, d.vy - c.vy) });
      if (spot >= 100 && !sack) { this.finish('td', { y: 100 }); return; }
      this.finish(sack ? 'sack' : 'tackle', { y: spot, by: d });
    }

    /* The thumb tap: dodge with the ball, or go up strong for a catch. */
    tap() {
      if (this.over) return null;
      if (this.phase === 'air') {
        if (this.clutch || this.tapped) return null;
        const left = this.ball.T - this.ball.t; this.tapped = true;
        this.clutch = left < 0.2 ? 2 : left < 0.42 ? 1 : 0;
        this.emit('clutch', { grade: this.clutch, p: this.target }); return this.clutch;
      }
      if (this.phase === 'ret') { const q = this.qb; if (q.down <= 0 && !q.lunge) { const c = this.carrier, dx = c.x - q.x, dy = c.y - q.y, m = hyp(dx, dy) || 1; q.lunge = { t: 0.34, vx: dx / m * 10, vy: dy / m * 10 }; this.act(q, 'lunge', 0.34); } return null; }
      const c = this.phase === 'run' ? this.carrier : this.phase === 'live' && !this.call.run && this.ball.state === 'held' ? this.qb : null;
      if (!c || c.dodge > 0 || c.cool > 0 || this.pending) return null;
      if (this.pips <= 0) { this.emit('gassed', { p: c }); return null; }
      this.pips--; this.used = (this.used || 0) + 1; this.aiming = false;
      c.dodge = Math.max(0.24, 0.45 - this.used * 0.05) + (this.lv.window || 0) + this.sk.wheels * 0.025; c.dodgeT = 0; c.cool = 0.5;
      const th = this.threat && this.threat.d;
      let side = this.stick.on && Math.abs(this.stick.x) > 0.3 ? Math.sign(this.stick.x) : 0, style = 'juke';
      if (th) {
        const rx = th.x - c.x, ry = th.y - c.y, ahead = Math.abs(Math.atan2(rx, ry)) < 0.6;
        if (!side) side = -Math.sign(rx) || this.rng.sign();
        if (Math.abs(c.x + side * 3) > HALF - 0.6) side = -side;
        style = this.phase === 'live' ? 'spin' : ahead && th.lunge && this.rng.chance(0.55) ? 'hurdle' : ahead ? (c.bulk > 1.1 && this.rng.chance(0.5) ? 'truck' : this.rng.chance(0.5) ? 'juke' : 'spin') : ry > -0.6 && this.rng.chance(0.55) ? 'stiff' : 'spin';
        if (style === 'stiff') { this.act(c, 'stiff', 0.42, Math.sign(rx) || 1); side = 0; }
      } else if (!side) side = this.rng.sign();
      if (style !== 'stiff') this.act(c, style, style === 'spin' ? 0.42 : 0.46, side || 1);
      if (style === 'juke' || style === 'spin') c.vx += side * (this.phase === 'live' ? 6.5 : 6);
      if (style === 'hurdle' || style === 'truck') c.vy += 1.4;
      this.emit('move', { p: c, style });
      return style;
    }

    /* ---- after an interception Lucas can run the thief down ---- */
    ret(dt) {
      const c = this.carrier, q = this.qb, s = this.stick; this.retT += dt; const late = clamp(this.retT - 2.4, 0, 3) * 0.16; /* he tires, the chase closes in */
      let best = null, bd = 8; for (const p of this.men) if (p.side === 'O' && p.down <= 0) { const g = near2(p, c); if (p.y < c.y + 1 && g < bd) { bd = g; best = p; } }
      let dx = best ? clamp((c.x - best.x) * 0.5, -0.9, 0.9) : -Math.sign(c.x) * 0.2; const m = hyp(dx, 1);
      if (c.down <= 0) this.push(c, dx / m * c.spd * 0.9, -c.spd * 0.9 / m, dt);
      for (const p of this.men) {
        if (p === c || p.down > 0) continue;
        this.act2(p, p.lunge ? 'lunge' : 'move'); p.face = null;
        if (p.lunge) { p.lunge.t -= dt; p.vx = p.lunge.vx; p.vy = p.lunge.vy; if (p.lunge.t <= 0) { p.lunge = null; p.down = 1.2; this.act(p, 'whiff', 0.4); continue; } } else if (p.side === 'O') {
          if (p === q && s.on && hyp(s.x, s.y) > 0.1) this.push(q, s.x * q.spd * (1.1 + late), s.y * q.spd * (1.1 + late), dt, 26);
          else { const g = near2(p, c), t = clamp(g / 12, 0, 1); this.go(p, c.x + c.vx * t, c.y + c.vy * t, p.spd * ((p === q ? 0.96 : 0.85) + late), dt); }
        } else this.go(p, c.x + (p.id % 5 - 2) * 2.4, c.y - 4, p.spd * 0.7, dt);
        if (p.side === 'O' && near2(p, c) < 1.12) {
          const sure = p === q ? 1 : 0.6; if (this.rng.chance(sure)) { this.act(p, 'wrap', 0.34); p.down = 9; c.down = 9; this.act(c, 'fall', 0.42, 1); this.emit('tackle', { p: c, d: p, x: c.x, y: c.y, force: 8, save: p === q }); this.finish('int', { y: c.y, turnover: true, by: p, save: p === q }); return; }
          p.down = 1.2; this.act(p, 'whiff', 0.4, 1);
        }
      }
      if (c.y <= 0) { this.finish('int', { y: 0, turnover: true, six: true }); return; }
      if (this.retT > 9) this.finish('int', { y: c.y, turnover: true });
    }

    bounds() {
      const c = this.phase === 'run' || this.phase === 'ret' ? this.carrier : this.phase === 'live' && this.ball.state === 'held' ? (this.carrier || this.qb) : null;
      if (!c) return;
      if (c.side === 'O' && c.y < -9.8) { this.emit('oob', { x: c.x, y: c.y }); this.finish(this.phase === 'live' ? 'sack' : 'tackle', { y: c.y, stop: true, oob: true }); return; } /* out over the back of the end zone */
      if (this.phase === 'run' && c.y >= 100 && Math.abs(c.x) < HALF + 0.4) { this.finish('td', { y: 100 }); return; }
      if (Math.abs(c.x) > HALF) {
        if (this.phase === 'ret') { this.finish('int', { y: c.y, turnover: true }); return; }
        this.emit('oob', { x: c.x, y: c.y });
        this.finish(this.phase === 'live' ? 'sack' : 'tackle', { y: c.y, stop: true, oob: true });
      }
    }

    finish(kind, o = {}) {
      if (this.over) return;
      this.over = true; this.overT = 0;
      let y = o.y === undefined ? this.los : o.y;
      const safety = kind !== 'td' && kind !== 'inc' && kind !== 'int' && y <= 0;
      if (!safety && kind !== 'int') y = clamp(y, 0.5, 100);
      const c = this.carrier, passed = !!this.caughtAt;
      const catcher = passed ? this.target : null, yards = kind === 'inc' || kind === 'int' ? 0 : y - this.los;
      this.result = {
        kind, why: o.why || null, spot: y, yards, td: kind === 'td', safety, turnover: !!o.turnover, touchback: !!o.touchback, six: !!o.six,
        first: kind !== 'inc' && kind !== 'int' && y >= this.first - 0.02, stop: !!o.stop, oob: !!o.oob, dive: !!o.dive, save: !!o.save,
        type: kind === 'sack' ? 'sack' : passed || kind === 'inc' || kind === 'int' ? 'pass' : 'run',
        thrown: !!this.thrown, air: this.thrown ? this.thrown.y - this.los : 0, throwD: this.thrown ? this.thrown.d : 0, catcher: catcher ? catcher.slot : null,
        runner: !passed && c && c.side === 'O' ? c.slot : null, scramble: !!this.scramble, dodges: this.dodges, perfects: this.perfects, by: o.by ? o.by.num : null, time: this.t
      };
      this.emit('over', { result: this.result });
    }

    /* everyone reacts once the whistle goes */
    wind(dt) {
      this.overT += dt;
      const r = this.result, good = r.td || (r.first && r.yards > 0) || r.yards > 12, bad = r.turnover || r.kind === 'sack' || r.safety;
      this.pairs.length = 0;
      for (const p of this.men) {
        p.pair = null; p.lunge = null; p.reach = null;
        if (p.down > 0) { if (p !== this.carrier && !(r.by && p.side === 'D') && this.overT > 0.9 && p.down > 1) p.down = 0.5; continue; }
        const mine = p.side === 'O';
        if (r.td && p === this.carrier) { if (this.overT < 0.7) { this.push(p, p.vx * 0.6, 3, dt); this.act2(p, 'move'); } else { this.push(p, 0, 0, dt); p.face = Math.PI; this.act2(p, p.party || (p.party = this.rng.pick(['sky', 'dance', 'flex', 'cheer']))); } continue; }
        if (p === this.qb && r.td && p !== this.carrier) { this.push(p, 0, 0, dt); p.face = this.overT > 1.1 ? Math.PI : 0; this.act2(p, this.overT < 0.25 ? 'move' : 'sky'); continue; }
        this.push(p, 0, 0, dt, 12);
        if (this.overT > 0.35 + (p.id % 5) * 0.09) {
          if ((mine && good) || (!mine && bad)) this.act2(p, (p.id % 3) ? 'cheer' : 'flex');
          else if ((mine && bad) || (!mine && r.td)) this.act2(p, (p.id % 2) ? 'knees' : 'sad');
          else this.act2(p, 'idle');
        }
      }
    }
  }

  QB.Play = Play;
}
