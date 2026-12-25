/* Runs a game from the first huddle to the final whistle: what to show next, and the camera, sound and effects for each moment. */
{
  const { clamp, lerp, damp, hyp } = QB, { el, svg, button, card, hud, say, sheet, $ } = QB.ui, S = QB.sound, { INK, GO, HOT } = QB.TONE;
  const pick = l => l[Math.floor(Math.random() * l.length)];
  const PRE = { tx: 0, scale: 14.6, pitch: 0.8, at: 0.7, f: 640, yaw: 0, tz: 0, mid: 0.5 };

  class Game {
    constructor(app) {
      this.app = app; this.v = app.view; this.m = null; this.P = null; this.mode = 'idle'; this.ts = 1; this.aim = null; this.rocket = false; this.flip = false; this.timers = []; this.hold = 0; this.bend = 0; this.bendTo = 1; this.tapAny = null; this.camp = null; this.look = 0;
      this.touch = new QB.ui.Touch($('touch'), this);
    }
    get d() { return this.app.career.d; }
    get kid() { return this.app.career.kid; } /* Easy mode */
    get fresh() { return this.kid && this.d.totals.games < 2; } /* still learning: a few extra words on screen */
    after(sec, fn) { this.timers.push({ t: sec, fn }); }
    freeze(sec) { this.hold = Math.max(this.hold, sec); }
    warp(sec, to) { this.bend = sec; this.bendTo = to; }

    /* ---- set the scene ---- */
    begin(m) {
      this.m = m; this.camp = null; this.rocket = this.flip = this.quickly = false; this.from = undefined; const s = m.s; this.stage(s.theme, s.place === 'A' ? m.foe : null, m.foe, s.kind === 'playoff' && s.place === 'N'); hud.show(true); this.flow();
    }
    stage(theme, host, foe, big) {
      const us = Object.assign({}, QB.SEA, { look: QB.KITS[this.d.kit].look }), v = this.v; this.us = us; this.foe = foe || QB.TEAMS[0];
      if (v.stadium) v.stadium.free(); v.stadium = new QB.Stadium({ theme, host: host || us, guest: host ? us : this.foe, home: !host, badge: host ? null : this.app.badge, words: host ? [host.city, host.nick, 'MAKE SOME NOISE', 'HOME TEAM'] : big ? ['THE BIG ONE', 'SEATTLE', 'FOR THE RING', 'LET IT FLY'] : undefined });
      v.fx.clear(); v.extra = null; v.aim = null; v.dim = 0; v.hype = 0.35; this.home = !host;
    }
    lucas(o) { const p = this.v.figure(Object.assign({ look: this.us.look, num: this.d.num, seed: 3, badge: this.app.badge }, o)); this.v.asMe(p, this.d); return p; }
    mate(k, o) { const m = QB.MATES[k]; return this.v.figure(Object.assign({ look: this.us.look, num: m.num, skin: m.skin, bulk: m.bulk, seed: m.num, badge: this.app.badge }, o)); }
    foeMan(num, o) { return this.v.figure(Object.assign({ look: this.foe.look, num, skin: QB.SKIN[num % 6], seed: num }, o)); }

    clear() { this.timers.length = 0; this.tapAny = null; this.aim = null; this.v.aim = null; this.v.extra = null; this.v.routes = 0; this.v.warn = false; this.hold = this.bend = 0; this.ts = 1; this.tick = null; this.guest = ''; this.touch.stick = this.touch.aim = null; say('note'); this.nudged = ''; if (!this.camp) say('coach'); sheet(false); this.rocketButton(false); }
    leave() { this.clear(); this.P = null; this.m = null; this.camp = null; this.mode = 'idle'; this.v.play = null; this.v.men = []; this.v.fieldMarks = null; say('coach'); hud.show(false); }

    /* what the rules say comes next */
    flow() {
      this.clear(); const s = this.m.s; this.app.keep(); hud.guard = this.d.guard; hud.set(this.m);
      const f = { play: 'huddle', two: 'huddle', try: 'tryChoice', foe: 'defend', onside: 'onside', break: 'rest', final: 'finish' }[s.step]; this[f]();
    }

    /* ---- the huddle ---- */
    huddle() {
      const m = this.m, s = m.s, L = m.los(), v = this.v; this.mode = 'huddle'; this.P = null; v.play = null; S.music('field'); S.crowd(this.home ? 0.3 : 0.42); v.hype = 0.35;
      v.fieldMarks = { los: L, first: s.step === 'two' ? 100 : s.first }; const men = [], cy = L - 7.2, ring = [[null, 0], ['X', 1], [72, 2], ['Y', 3], [60, 4], ['Z', 5], [75, 6], ['B', 7]];
      for (const [k, i] of ring) { const a = i / 8 * Math.PI * 2, o = { x: Math.sin(a) * 2.5, y: cy + Math.cos(a) * 2.1, h: Math.atan2(-Math.sin(a), -Math.cos(a)), act: 'idle' }; men.push(k === null ? this.lucas(o) : typeof k === 'string' ? this.mate(k, o) : v.figure(Object.assign({ look: this.us.look, num: k, skin: QB.SKIN[k % 6], bulk: 1.3, seed: k, badge: this.app.badge }, o))); }
      [[-3.5, 1.4, 91], [0.4, 1.4, 99], [3.6, 1.4, 94], [-5, 5, 54], [4.6, 5, 52], [-11, 6, 24], [11, 6, 21], [1, 12, 31]].forEach(([x, y, n]) => men.push(this.foeMan(n, { x, y: Math.min(L + y, 108), h: Math.PI, act: 'idle', bulk: n > 90 ? 1.28 : n > 50 ? 1.12 : 1 })));
      v.men = men; v.look(Object.assign({}, PRE, { ty: L - 5.2, at: 0.52, scale: 13.4 }), 5); this.calls(s.offers);
      if (s.down === 3 && s.step === 'play' && !this.kid) { say('note', pick(QB.BOOTH.third)); this.after(1.8, () => say('note')); }
    }
    calls(ids) {
      const m = this.m, s = m.s, o = s.opts || {}, kid = this.kid, soft = m.lv.assist >= 0.8, tip = kid || (soft && s.down === 4) ? m.advice() : {}, more = [], opt = (what, label, sub, fn) => more.push(button(tip.what === what ? 'btn.go' : 'btn', [label, el('small', null, sub)], fn));
      if (o.fg) opt('fg', 'Field goal', kid ? '3 points' : soft ? `3 points, ${o.fg} yards` : `${o.fg} yards`, () => this.kick('fg', o.fg));
      if (o.punt) opt('punt', 'Punt', soft ? 'Kick it far away' : 'Give it back', () => { S.play('boot'); this.told(m.punt()); });
      if (o.kneel) opt('kneel', 'Kneel', 'Run the clock', () => { S.play('tap'); this.told(m.kneel()); });
      const two = s.step === 'two', last = s.down === 4 && !two, head = two ? (kid ? 'Go for 2 points' : 'Two yards for two points') : last ? (kid ? 'Last try!' : 'Fourth down. Go for it?') : 'Pick a play', side = kid ? tip.line || m.goText : two ? '' : m.downText(), flip = () => { S.play('card'); this.flip = !this.flip; this.calls(ids); };
      sheet(true, el('div.cap', null, el('h2', null, head), el('span', null, side)), el('div.cards', null, ids.map(id => card(QB.play(id), this.flip, () => this.line(QB.play(id)), kid, kid && id === tip.id))), more.length ? el('div.row', null, more) : null,
        el('div.row', null, button('btn', kid ? 'More plays' : 'Whole playbook', () => { S.play('card'); this.playbook(); }), kid ? null : button('btn', this.flip ? 'Flip back' : 'Flip', flip)));
    }
    playbook() {
      const s = this.m.s, all = QB.PLAYS.filter(p => !p.special || s.offers.includes(p.id));
      const node = sheet(true, el('div.cap', null, el('h2', null, 'Playbook'), button('btn', 'Back', () => { S.play('back'); this.calls(s.offers); })), el('div.cards', null, all.map(p => card(p, this.flip, () => this.line(p), this.kid)))); node.scrollTop = 0;
    }
    /* a short result with no snap: punt, kneel */
    told(out) { if (this.kid) this.m.plain(out); this.app.keep(); sheet(false); hud.set(this.m); this.v.fx.say(out.title, { sx: this.v.mx, sy: this.v.h * 0.36, size: 40, still: true, d: 1.2 }); say('note', out.sub); this.mode = 'after'; this.after(1.5, () => this.flow()); this.tapAny = () => { this.flow(); return true; }; }

    /* ---- at the line ---- */
    line(call) {
      const m = this.m, s = m.s, L = m.los(), v = this.v; S.play('card'); this.call = call; this.mode = 'line';
      if (!this.def || this.defKey !== s.turn) { this.def = m.defense(call); this.defKey = s.turn; } else if (call.id === 'hail') this.def = 'prevent';
      const P = this.P = new QB.Play({ los: L, first: s.step === 'two' ? 100 : s.first, call, flip: this.flip, level: s.level, form: m.form, skill: s.skill, foe: m.ratings(), def: this.def, wet: v.stadium.T.wet || 0, lefty: this.d.lefty, num: this.d.num });
      this.setLine(P, call); this.lineSheet(call);
    }
    setLine(P, call) {
      const v = this.v; v.dress(P, this.us.look, this.foe.look, this.d, this.app.badge); v.routes = 1; v.marks = true; v.fieldMarks = { los: P.los, first: P.first }; const vis = P.sk.vision; v.warn = !!P.lv.near || (vis >= 2 && (vis >= 4 || !P.men.some(d => d.disguised)));
      v.look(Object.assign({}, PRE, { ty: P.los - 5.2, at: v.h < 620 ? 0.63 : PRE.at }), 7); v.dim = 0; this.ready = performance.now() + 260; this.aim = v.aim = null;
    }
    lineSheet(call) {
      const tip = !this.kid ? call.tip : !call.run ? 'Tap the glowing teammate to throw.' : call.run.who === 'Q' ? 'Lucas runs with it. Slide your thumb to steer.' : 'Hand it off, then slide your thumb to steer.';
      sheet(false, el('div.line-tip', null, el('b', null, call.name), tip), el('div.row', null, button('btn', 'Change', () => { S.play('back'); this.huddle(); }), this.kid ? null : button('btn', 'Flip', () => { this.flip = !this.flip; this.line(call); }), button('btn.go', 'Hike', () => this.hike(), { id: 'hike' })));
      this.rocketButton(this.m && this.m.s.heat >= 1 && !call.run); this.v.routes = 1;
    }
    rocketButton(on) {
      let b = $('rocket'); if (!on) { this.rocket = false; if (b) b.remove(); return; } if (b) return;
      const T = this.touch; b = button('', 'Rocket arm', () => { if (b.dragged) { b.dragged = false; return; } this.rocket = !this.rocket; b.classList.toggle('on', this.rocket); b.setAttribute('aria-pressed', this.rocket); S.play(this.rocket ? 'heat' : 'back'); say('coach', this.rocket ? this.kid ? 'Rocket throw ready! Nobody can block it.' : 'Next throw is a rocket: faster, and nobody can pick it off.' : ''); this.after(1.8, () => { if (!this.camp) say('coach'); }); }, { id: 'rocket', 'aria-pressed': 'false' }); document.body.insertBefore(b, $('sheet'));
      /* the right thumb rests here, so a drag that starts on the button aims like any other */
      b.addEventListener('pointerdown', e => { b.dragged = false; if (this.mode === 'live' && !(T.aim && T.aim.live)) T.aim = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), live: false, far: 0 }; }); b.addEventListener('pointermove', e => T.move(e.pointerId, e.clientX, e.clientY));
      for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, e => { const a = T.aim; if (!a || a.id !== e.pointerId) return; if (a.live && a.far >= 30) { b.dragged = true; T.up(e.pointerId, t === 'pointercancel'); } else { T.aim = null; this.aimEnd(true); } });
      if (this.mode === 'line') b.style.bottom = `calc(${$('sheet').offsetHeight + 8}px)`;
    }
    hike() {
      if (this.mode !== 'line' || performance.now() < this.ready) return; this.mode = 'live'; sheet(false); S.play('hut'); S.music(null); S.crowd(this.home ? 0.55 : 0.7); this.v.hype = 0.6; const b = $('rocket'); if (b) b.style.bottom = '';
      this.touch.settle(!!this.P.call.run); this.look = 0; this.after(0.2, () => { if (this.P) this.P.snap(); });
    }

    /* ---- hands on ---- */
    aimStart() { const P = this.P; if (!P || P.phase !== 'live' || P.call.run || P.ball.state !== 'held' || P.pending) return; this.aim = { x: 0, y: 0 }; P.aiming = true; S.play('tap'); }
    aimEnd(lost) {
      const P = this.P, a = this.aim; this.aim = this.v.aim = null; if (!P) return; P.aiming = false; if (!a || lost || a.cancel || !a.plan) return;
      const hot = this.rocket && !this.camp; if (P.throwTo(a.x, a.y, { rocket: hot }) && hot) this.spend();
    }
    spend() { this.rocket = false; this.rocketButton(false); if (this.m) { this.m.s.heat = 0; hud.heat(0); } }
    aimMove(P) {
      const t = this.touch.aim, v = this.v, cam = v.cam; if (t && t.live && !this.aim) this.aimStart(); /* the drag began before the ball was in Lucas's hands */ const a = this.aim; if (!t || !a) return; if (P.ball.state !== 'held' || P.phase !== 'live') { this.aimEnd(true); return; }
      const q = cam.project(P.qb.x, P.qb.y, 0), qx = q.x, qy = q.y, dx = t.x - t.x0, dy = t.y - t.y0, d = Math.hypot(dx, dy); if (dy < -24) a.up = true;
      const sling = this.d.aim === 'sling' || (a.back = a.back || (!a.up && dy > 30 && dy > Math.abs(dx) * 0.7)), k = sling ? -2.5 : 2.15; /* pulling straight back is a slingshot, whatever the setting */
      const hz = cam.cy - Math.tan(cam.pitch) * cam.f + 30, g = cam.ground(clamp(qx + dx * k, -60, v.w + 60), Math.max(hz, qy + dy * k)); a.x = clamp(g.x, -24, 24); a.y = Math.min(g.y, 109); a.cancel = d < 28 || (!!a.up && dy > 20 && !sling);
      if (a.own === undefined) a.own = P.lv.assist >= 0.8 && Math.hypot(t.x0 - qx, t.y0 - (qy - 14)) < 46; if (a.own && !sling && !a.cancel) { const w = this.under(P, t.x, t.y, 46 * v.u); if (w) { const m = P.meet(w); a.x = m.x; a.y = m.y; } } /* sliding a finger from Lucas to a teammate throws to that teammate */
      const rocket = this.rocket && !this.camp;
      a.plan = P.plan(a.x, a.y, rocket); a.beat = (a.beat || 0) + 1; if (a.beat % 4 === 1) a.risk = rocket ? [] : P.risk(a.plan); P.lookAngle = Math.atan2(a.plan.x - P.qb.x, Math.max(0.5, a.plan.y - P.qb.y)); a.fx = t.x; a.fy = t.y; a.ox = t.x0; a.oy = t.y0; v.aim = a;
      if (a.plan.lock !== a.was) { a.was = a.plan.lock; if (a.was) { S.play('tick'); QB.buzz(6, this.d.buzz); } }
    }
    /* the teammate whose letter or body is nearest to a spot on the screen */
    under(P, x, y, reach) { let best = null; for (const k in P.elig) { const p = P.elig[k]; if (p.job === 'stay' || p.sx === undefined) continue; const g = Math.min(Math.hypot(p.sx - x, p.sy - y), Math.hypot(p.gx - x, p.gy - y)) - (p === P.best ? 14 : 0); if (g < reach) { reach = g; best = p; } } return best; }
    tapField(x, y, low) {
      const P = this.P; if (!P || P.over || this.mode !== 'live') return; const kid = P.lv.kid; if (P.turned) { P.tap(); return; }
      if (P.phase === 'live' && !P.call.run && (kid || !low)) { const up = P.lv.assist >= 0.8 && y < this.v.cam.project(P.qb.x, P.qb.y, 0).y - 50, best = this.under(P, x, y, (kid ? (low ? 46 : 100) : up ? 90 : 40) * this.v.u); if (best) { this.quick(best); return; } }
      if (P.phase === 'live' && ((kid && !P.threat) || (this.camp && this.camp.i === 0))) return; /* Easy mode and the first lesson: a tap at nothing costs nothing */
      P.tap();
    }
    /* a word of help when nothing is happening (Easy mode), or when somebody else is under the thumb */
    nudge(P) {
      let t = ''; if (this.guest && P.phase === 'run' && P.runT < 2.4) t = `You are ${this.guest} now! Slide to steer.`; else if (!P.lv.kid) t = ''; else if (P.phase === 'live' && !P.call.run && P.ball.state === 'held' && !P.pending && !this.aim) { if (P.t > (this.fresh ? 1.2 : 3.6)) t = 'Tap the glowing teammate!'; } else if (P.phase === 'run' && this.fresh && P.runT > 0.35 && !(this.touch.stick && this.touch.stick.used) && !P.threat) t = 'Slide your thumb to steer.';
      if (t !== this.nudged) { this.nudged = t; say('coach', t); }
    }
    quick(p) { const hot = this.rocket && !this.camp; if (p && this.P.throwAt(p, { rocket: hot }) && hot) this.spend(); }
    keyGo() { if (this.tapAny) return this.tapAny(this.v.w / 2, this.v.h / 2); if (this.mode === 'line') { this.hike(); return true; } if (this.mode === 'live' && this.P) { this.P.tap(); return true; } return false; }
    keyPass(k) { const P = this.P; if (P && !P.turned && this.mode === 'live' && P.phase === 'live' && !P.call.run && P.elig[k] && P.elig[k].job !== 'stay') this.quick(P.elig[k]); }

    /* ---- every frame ---- */
    update(real) {
      for (let i = 0; i < this.timers.length; i++) { const t = this.timers[i]; t.t -= real; if (t.t <= 0) { this.timers.splice(i, 1); i--; t.fn(); } }
      const P = this.P, v = this.v; let dt = real;
      if (P && (this.mode === 'live' || this.mode === 'after' || this.mode === 'line')) {
        let to = 1; const vis = P.sk.vision, lv = P.lv;
        if (this.mode === 'live' && !P.over) {
          this.touch.feed(P); if (P.turned) to = this.guardPace(P, real); else { const c = this.camp; if (c && c.kid && c.i === 1 && c.tries) P.stick.x *= 0.25; /* second go at dodging: stay in front of the tackler */ this.aimMove(P);
          if (this.aim) to = Math.max(0.12, lv.slow * (1 - vis * 0.07)); else if (P.threat && P.phase === 'run' && P.pips > 0 && P.carrier.dodge <= 0 && P.threat.t < (lv.kid ? 0.6 : 0.5)) to = Math.max(lv.kid ? 0.2 : 0.3, lv.threat * (1 - vis * 0.05)); else if (lv.kid && P.phase === 'live' && !P.call.run && P.ball.state === 'held') to = P.threat && P.threat.t < 0.6 ? 0.34 : lv.pace; else if (lv.near && P.phase === 'live' && !P.call.run && P.ball.state === 'held' && P.threat && P.threat.t < 0.7) to = lv.near; else if (P.phase === 'air' && P.ball.T - P.ball.t < 0.34 && P.target && P.men.some(d => d.side === 'D' && d.down <= 0 && hyp(d.x - P.ball.x1, d.y - P.ball.y1) < 2.4)) to = 0.6; }
        }
        if (this.bend > 0) { this.bend -= real; to = Math.min(to, this.bendTo); } if (!P.turned) v.teach = !!this.camp || this.fresh; if (this.camp) to = this.campRead(P, this.campPace(P, to, real), real);
        this.ts = to < this.ts ? damp(this.ts, to, 26, real) : damp(this.ts, to, 11, real); if (this.hold > 0) { this.hold -= real; dt = 0; } else dt = real * this.ts;
        let left = dt; while (left > 0.0001) { const h = Math.min(left, 1 / 50); P.step(h); left -= h; if (P.events.length) this.hear(P); if (this.P !== P) break; }
        if (this.P === P) { if (P.phase === 'live' && !P.call.run && !P.turned) { this.look -= dt; if (this.look <= 0) { this.look = 0.09; for (const k in P.elig) if (P.elig[k].job !== 'stay') P.open(P.elig[k]); if (P.lv.kid) P.suggest(); } } if ((P.lv.kid || this.guest) && this.mode === 'live' && !this.camp && !P.over && !P.turned) this.nudge(P); this.film(P, real); if (this.mode === 'live' && this.m) hud.clock(this.m, this.m.s.step === 'two' ? 0 : P.t); if (this.mode !== 'line') v.routes = Math.max(0, v.routes - real * 4); }
      } else if (this.tick) this.tick(real);
      v.fx.step(dt, real); v.draw(dt, real); if (this.mode === 'live' && P && !P.over) this.stickArt(P);
    }

    /* where to point the camera while a play is alive */
    film(P, real) {
      const v = this.v, b = P.ball, q = P.qb; if (this.mode === 'line') return; if (P.turned) { this.guardFilm(P); return; } let o;
      if (P.phase === 'live') { const c = P.call.run && P.carrier ? P.carrier : q; o = { tx: clamp(c.x * 0.62, -9, 9), ty: c.y, scale: this.aim ? 13.6 : 14.4, pitch: 0.94, at: 0.76, f: 820 }; v.look(o, 4); } else if (P.phase === 'air') { const u = clamp(b.t / b.T, 0, 1), e = u * u * (3 - 2 * u); o = { tx: lerp(q.x * 0.62, clamp(b.x1 * 0.74, -12, 12), e), ty: lerp(q.y, b.y1 - 2, e), scale: lerp(14.2, 17.5, e), pitch: 0.92, at: lerp(0.76, 0.64, e), f: 780 }; v.look(o, 6); } else if (P.phase === 'run' || P.phase === 'ret') { const c = P.carrier, back = P.phase === 'ret'; o = { tx: clamp(c.x * 0.78 + c.vx * 0.12, -14, 14), ty: c.y + (back ? -3 : 2), scale: P.over ? 21 : 17, pitch: P.over ? 0.72 : 0.88, at: back ? 0.5 : 0.7, f: 740 }; v.look(o, P.over ? 2.6 : 4.6); }
    }

    /* thumbstick and drag marks, over everything */
    stickArt(P) {
      const { ctx, w, h, u } = this.v, t = this.touch, s = t.stick; const pass = P.turned ? this.v.teach : P.phase === 'live' && !P.call.run, R = 54;
      const ring = (x, y, r, a, dot, dx = 0, dy = 0) => { ctx.globalAlpha = a; ctx.fillStyle = 'rgba(7,19,37,.4)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.fillStyle = dot; ctx.beginPath(); ctx.arc(x + dx, y + dy, r * 0.44, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.stroke(); ctx.globalAlpha = 1; };
      if (s && (s.used || !s.run)) { let dx = s.x - s.x0, dy = s.y - s.y0; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; } ring(s.x0, s.y0, R, s.run || P.phase !== 'live' ? 0.45 : 0.75, GO, dx, dy); } else if (pass && !s && !(this.camp && this.camp.i === 0)) ring(t.side === 'left' ? 72 : w - 72, h - 92 * Math.min(1.1, u), R * 0.82, 0.4, '#ffffff');
      const a = this.aim; if (a && a.ox !== undefined) { ctx.lineCap = 'round'; ctx.globalAlpha = 0.85; ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(a.ox, a.oy, 20, 0, 7); ctx.stroke(); ctx.strokeStyle = a.cancel ? HOT : '#fff'; ctx.lineWidth = 2.6; ctx.stroke(); if (a.cancel) { ctx.beginPath(); ctx.moveTo(a.ox - 7, a.oy - 7); ctx.lineTo(a.ox + 7, a.oy + 7); ctx.moveTo(a.ox + 7, a.oy - 7); ctx.lineTo(a.ox - 7, a.oy + 7); ctx.stroke(); } ctx.globalAlpha = 1; }
    }

    /* ---- what just happened ---- */
    hear(P) {
      if (P.turned) { this.hearGuard(P); return; }
      const v = this.v, fx = v.fx, W = QB.WORDS, T = v.stadium.T, grass = T.snow ? '#f4fafc' : QB.shade(T.turf[1], -0.2), buzz = p => QB.buzz(p, this.d.buzz); const ev = P.events.splice(0);
      const shout = (list, p, o = {}) => fx.say(pick(list), Object.assign({ x: p.x, y: p.y, z: 4.4, size: 24 * v.u }, o));
      for (const e of ev) {
        const p = e.p; if (this.camp) this.campHear(e, P);
        switch (e.type) {
          case 'snap': S.play('snap'); this.hands = 0; break;
          case 'bump': if (Math.random() < 0.5) S.play('bump'); fx.dust(e.x, e.y, 2, 'rgba(230,236,220,.35)', 1.2); break;
          case 'handoff': S.play('card'); { const m = QB.MATES[P.call.run.who]; if (m && P.lv.assist >= 0.8 && !this.camp && this.d.led < 3) { this.d.led++; this.guest = m.name; } } break; /* no name to tell when Lucas keeps it */
          case 'scramble': this.rocketButton(false); shout(['LUCAS RUNS!', 'TAKING OFF!'], P.qb, { fill: GO }); S.crowd(0.85); break;
          case 'throw': this.rocketButton(false); S.play(e.rocket ? 'rocket' : 'throw'); if (e.rocket) { v.jolt(0.4); fx.sparks(P.qb.x, P.qb.y, 2.6, 14, '#ffb04a', 9); shout(['ROCKET!'], P.qb, { fill: '#ffb04a' }); } break;
          case 'clutch': this.hands = e.grade; if (e.grade === 2) fx.say('PERFECT HANDS', { x: P.ball.x1, y: P.ball.y1, z: 4.6, size: 20 * v.u, fill: GO, lane: 1, d: 0.7 }); else if (e.grade === 0 && !this.kid) fx.say('TOO EARLY', { x: P.ball.x1, y: P.ball.y1, z: 4.6, size: 15 * v.u, fill: '#dfe8ee', lane: 1, d: 0.6 }); break;
          case 'catch': S.play('catch'); S.swell(clamp(0.16 + e.d * 0.008, 0.16, 0.6), 1.3); S.crowd(0.95); v.hype = 1; fx.ring(e.x, e.y, '#ffffff', 2.4, 0.35); fx.dust(e.x, e.y, 5); buzz(12); if (e.d > 26) fx.say(pick(W.big), { sx: v.mx, sy: v.h * 0.3, still: true, fill: '#ffd84d', size: 34 * v.u, d: 1.1 }); else if (e.contested && this.hands !== 2) shout(['STRONG HANDS!', 'IN TRAFFIC!', 'MINE!'], p); break;
          case 'move': S.play('whoosh'); break;
          case 'gassed': fx.say('NO DODGES LEFT', { x: p.x, y: p.y, z: 4.2, size: 15 * v.u, fill: '#dfe8ee', d: 0.7 }); break;
          case 'dodge': shout(W.dodge, p, { size: 21 * v.u }); fx.turf(e.d.x, e.d.y, 7, grass); this.warp(0.12, 0.45); buzz(10); break;
          case 'perfect': S.play('perfect'); shout(W.perfect, p, { fill: GO, size: 25 * v.u }); this.freeze(0.05); this.warp(0.24, 0.35); fx.ring(p.x, p.y, GO, 3.6, 0.45); fx.sparks(p.x, p.y, 1.4, 12, GO, 7); fx.turf(e.d.x, e.d.y, 9, grass); v.jolt(0.25); buzz([12, 30, 12]); break;
          case 'truck': S.play('truck'); shout(W.truck, p, { fill: '#ffd84d' }); this.freeze(0.07); v.jolt(0.6); fx.turf(p.x, p.y, 12, grass, 6); buzz(30); break;
          case 'whiff': S.play('hit', { v: 0.32 }); fx.turf(p.x, p.y, 6, grass, 3.4); fx.dust(p.x, p.y, 4); break;
          case 'tackle': { const f = clamp((e.force || 6) / 13, 0.35, 1); S.play('hit', { v: 0.55 + f * 0.45 }); v.jolt(0.3 + f * 0.45); this.freeze(0.045 + f * 0.05); fx.turf(e.x, e.y, 10, grass, 5); fx.dust(e.x, e.y, 7); buzz(e.sack ? [40, 40, 40] : 28); if (e.save) shout(['LUCAS MAKES THE STOP!'], p, { fill: GO }); break; }
          case 'bat': S.play('bat'); fx.sparks(e.x, e.y, e.z || 2, 6, '#ffffff', 5); S.groan(0.26); break;
          case 'drop': S.play('bat'); S.groan(0.3); break;
          case 'pick': S.play('catch'); S.groan(0.6); S.play('bad'); shout(W.pick, p, { fill: HOT, size: 30 * v.u, d: 1.3 }); this.warp(0.5, 0.3); v.hype = 0.25; buzz([50, 50, 90]); if (P.over) break; this.touch.keep(); this.touch.recenter(); say('coach', this.kid ? 'They caught it! Tap to tackle.' : 'Tap or steer Lucas to make the tackle'); this.after(1.6, () => { if (!this.camp) say('coach'); }); break;
          case 'bounce': S.play('bounce'); fx.dust(e.x, e.y, 3, 'rgba(230,236,220,.4)', 1); break;
          case 'oob': break;
          case 'over': this.whistle(P, e.result); break;
        }
      }
    }

    whistle(P, r) {
      this.aim = this.v.aim = null; const v = this.v; if (this.camp) { this.campOver(P, r); return; }
      const m = this.m, out = m.apply(r, this.call), s = m.s; this.app.keep(); this.mode = 'after'; this.rocketButton(false); say('coach'); const first = out.title === 'FIRST DOWN'; if (this.kid) m.plain(out, r); if (!r.td) this.after(0.12, () => S.play('whistle', { two: r.kind === 'inc' }));
      const B = QB.BOOTH, fill = out.tone === 'good' || out.tone === 'td' ? GO : out.tone === 'bad' ? HOT : '#ffffff'; let line = '';
      if (r.td) { this.after(0.5, () => this.celebrate(P, out)); S.play('td'); v.hype = 1.2; S.crowd(1.2); QB.buzz([40, 40, 40, 40, 120], this.d.buzz); return; }
      if (r.kind === 'int') line = pick(B.pick); else if (r.type === 'sack') line = pick(B.sack); else if (r.kind === 'inc') line = r.why === 'bat' || r.why === 'drop' ? '' : pick(B.miss); else if (r.scramble) line = pick(B.scramble); else if (out.yards > 24 && r.type === 'pass') line = pick(B.bomb); else if (r.type === 'run' && out.yards > 3) line = pick(r.runner === 'B' ? B.run : B.run.filter(l => !l.includes('Tugboat'))); else if (r.first && Math.random() < 0.5) line = pick(B.short);
      if (this.kid) line = '';
      const title = out.title || (r.type === 'sack' ? pick(QB.WORDS.sack) : r.kind === 'inc' ? (r.why === 'bat' ? pick(QB.WORDS.bat) : r.why === 'drop' ? pick(QB.WORDS.drop) : r.why === 'oob' ? 'OUT OF BOUNDS' : pick(QB.WORDS.miss)) : out.yards >= 20 ? 'BIG GAIN' : '');
      this.after(0.38, () => { hud.set(m); if (title) v.fx.say(title, { sx: v.mx, sy: v.h * 0.34, size: 38 * Math.min(1.25, v.u), fill, still: true, d: 1.5, lane: 2 }); say('note', out.sub, line); if (first) { S.play('first'); S.swell(0.3, 1.4); } else if (r.type === 'sack' || out.tone === 'bad') S.groan(0.4); if (s.heat >= 1 && !this.wasHot) { S.play('heat'); } this.wasHot = s.heat >= 1; });
      v.hype = out.tone === 'good' ? 0.9 : 0.35; S.crowd(out.tone === 'good' ? 0.8 : 0.35);
      const go = () => { this.flow(); return true; }; this.after(0.7, () => { this.tapAny = go; }); const words = `${out.sub || ''} ${line}`.trim().split(/\s+/).length, read = this.kid ? 0.35 : P.lv.assist >= 0.8 ? 0.25 : 0; this.after(Math.max(title || line ? 2.1 : 1.5, read && Math.min(4.5, 0.9 + words * read)), go); /* time to read it */
    }

    /* ---- six points ---- */
    celebrate(P, out) {
      const v = this.v, c = P.carrier, mine = c === (P.lucas || P.qb); this.mode = 'party'; this.P = null; v.play = null; hud.set(this.m); v.fieldMarks = { plain: true }; const y = 105.4, act = pick(['sky', 'dance', 'flex', 'cheer']);
      const star = mine ? this.lucas({ x: 0, y, act, ball: 'carry' }) : v.figure({ look: c.look, num: c.num, skin: c.skin, bulk: c.bulk, badge: c.badge, seed: c.seed, x: 0.95, y, act, ball: 'carry' }); const men = [star];
      if (!mine) men.push(this.lucas({ x: -1.35, y: y - 0.5, h: Math.PI + 0.3, act: 'cheer' })); let i = 0; for (const k of ['X', 'Z', 'Y', 'B']) { if (QB.MATES[k].num === c.num) continue; const x = [-3.6, 3.7, -5.4, 5.6][i++]; men.push(this.mate(k, { x, y: y + 1.6 + (i % 2) * 0.8, h: Math.PI - x * 0.06, act: pick(['cheer', 'dance', 'flex']) })); }
      v.men = men; v.cut({ tx: 0, ty: y - 0.4, scale: 35, pitch: 0.11, at: 0.79, f: 520 }); v.look({ scale: 43, tx: 0 }, 0.7);
      v.fx.confetti(v.w, v.h, 110, [this.us.look.trim, '#ffffff', this.us.look.jersey, '#ffd84d']); v.fx.say(out.yards === undefined ? (this.kid ? '2 MORE POINTS!' : 'TWO MORE!') : pick(mine ? QB.WORDS.own : QB.WORDS.td), { sx: v.mx, sy: v.h * 0.27, size: 52 * Math.min(1.3, v.u), fill: GO, still: true, d: 3, lane: 2 });
      const slot = Object.keys(P.elig).find(k => P.elig[k] === c), who = mine ? 'Lucas' : P.turned ? c.name : slot ? QB.MATES[slot].name : 'Seattle', far = out.yards > 0 ? `${out.yards} ${out.yards === 1 ? 'yard' : 'yards'}` : ''; say('note', far ? `${far}, ${P.turned ? `${who} takes it all the way back` : P.thrown && !mine ? `Lucas to ${who}` : who}` : `${who} is in`, pick(QB.BOOTH.td)); $('note').classList.add('low');
      const go = () => { this.flow(); return true; }; this.after(1.6, () => { this.tapAny = go; }); /* taps meant for a dodge must not skip the dance */ this.after(3.2, go);
    }

    tryChoice() {
      const m = this.m, s = m.s, lead = s.us - s.them; if (this.kid && !(s.q === 4 && lead === -2)) { this.kick('xp', 33); return; } this.mode = 'choice'; this.kickView(33); const hint = s.q === 4 || s.ot ? (lead === -2 || lead === 1 || lead === 5 ? 'Two would help here.' : '') : '';
      sheet(true, el('div.cap', null, el('h2', null, 'After the touchdown'), el('span', null, hint)), el('div.row', null, button(this.kid ? 'btn' : 'btn.go', ['Kick for one', el('small', null, this.kid ? '1 point' : 'Tap to time it')], () => this.kick('xp', 33)), button(this.kid ? 'btn.go' : 'btn', ['Go for two', el('small', null, this.kid ? 'Ties the game!' : 'One play from the 2')], () => { S.play('tap'); m.goForTwo(); this.flow(); })));
    }
    onside() {
      this.mode = 'choice'; this.kickView(56); const m = this.m, soft = m.lv.assist >= 0.8;
      sheet(true, el('div.cap', null, el('h2', null, 'Time is short')), el('p.soft', null, 'Kick it deep and trust the defense, or try to steal the ball back.'), el('div.row', null, button(soft ? 'btn.go' : 'btn', 'Kick deep', () => { S.play('boot'); m.giveBall(25, false, true); m.offer(); this.flow(); }), button(soft ? 'btn' : 'btn.go', ['Onside kick', el('small', null, soft ? 'Hard to do' : 'Tap dead center')], () => this.kick('onside', 45))));
    }

    /* ---- the kicking game: stop the arrow, mind the wind ---- */
    kickView(dist) {
      const v = this.v, y = 110 - dist; this.P = null; v.play = null; v.fieldMarks = { los: null, first: null, plain: true }; const men = this.kickers = { boot: v.figure({ look: this.us.look, num: 3, skin: QB.SKIN[1], seed: 9, x: -1.5, y: y - 2.6, h: 0.35, act: 'idle', badge: this.app.badge }), hold: this.lucas({ x: 0.9, y: y + 0.1, h: -Math.PI / 2, act: 'knees' }) };
      const line = [-3, -1, 1, 3].map((x, i) => v.figure({ look: this.us.look, num: [72, 60, 75, 88][i], skin: QB.SKIN[(i * 2 + 1) % 6], bulk: 1.28, seed: 40 + i, x, y: y + 6.6, h: 0, act: 'set3' })), wall = [-3.8, -1.3, 1.3, 3.8].map((x, i) => this.foeMan([91, 99, 94, 52][i], { x, y: y + 8.2, h: Math.PI, bulk: 1.25, act: 'set3' })); this.wall = wall;
      v.men = [men.boot, men.hold, ...line, ...wall]; v.look({ tx: 0, ty: y - 0.5, scale: 25, pitch: 0.36, at: 0.72, f: 640, yaw: 0, tz: 0, mid: 0.5 }, 6);
    }
    kick(kind, dist) {
      S.play('tap'); this.mode = 'kick'; this.kickView(dist); S.music(null); S.crowd(0.4); const v = this.v, y = 110 - dist, T = v.stadium.T, lv = this.m.lv, soft = lv.assist >= 0.8 && kind !== 'onside', windy = soft ? 0 : T.rain || T.snow ? 2.6 : 1.7;
      const k = this.k = { t: 0, a: 0, wind: kind === 'fg' ? (Math.random() * 2 - 1) * windy : 0, amp: kind === 'onside' ? 9 : clamp(5 + dist * 0.12, 8, 12.4), rate: (kind === 'xp' ? 1.75 : 1.9 + Math.max(0, dist - 30) * 0.018) * lv.arrow, room: lv.posts, soft, y, dist, kind, ball: null, p: Math.random() * 6 };
      const mph = Math.round(Math.abs(k.wind) * 6), way = k.wind > 0 ? 'right' : 'left';
      sheet(false, el('div.line-tip', null, el('b', null, kind === 'onside' ? 'Onside kick' : `${dist}-yard ${kind === 'xp' ? 'extra point' : 'field goal'}`), soft ? 'Tap when the arrow turns green!' : kind === 'fg' ? (mph < 2 ? 'No wind. Tap when the arrow is centered.' : `${mph} mph wind blowing ${way}. Aim a little ${way === 'right' ? 'left' : 'right'}, then tap.`) : kind === 'onside' ? 'Tap when the arrow is dead center.' : 'Tap when the arrow is centered.'));
      v.extra = { turf: (ctx, cam) => this.kickArrow(ctx, cam, k), over: (ctx, cam) => this.kickBall(ctx, cam, k) };
      this.tick = real => { if (!k.ball) { k.t += real; k.a = Math.sin(k.t * k.rate + k.p); } else { k.ball.t += real; if (!k.done && k.ball.t >= k.ball.T) { k.done = true; this.kicked(k); } } }; this.after(0.35, () => { this.tapAny = () => { this.boot(k); return true; }; });
    }
    boot(k) {
      if (k.ball) return; this.tapAny = null; const v = this.v, { boot, hold } = this.kickers; boot.act = 'boot'; boot.actT = 0; boot.actD = 0.5; v.fx.turf(0, k.y, 6, QB.shade(v.stadium.T.turf[1], -0.2), 4); S.play('boot'); QB.buzz(20, this.d.buzz); for (const w of this.wall) { w.act = 'reach'; w.reach = { x: w.x, y: w.y, z: 4.4 }; } hold.act = 'idle'; sheet(false);
      const on = k.kind === 'onside', far = on ? 13 : k.dist + 7, u = k.dist / far, x1 = on ? k.a * k.amp / u : ((k.a * k.amp + k.wind) * 3.1 / k.room + k.wind * (u - u * u)) / u; /* it crosses the posts where it is judged: a good kick looks good */ k.ball = { t: 0, T: on ? 0.9 : 1.25 + k.dist * 0.012, x1, far, H: on ? 2.2 : 9.5 + k.dist * 0.08 }; if (!on) v.look({ ty: k.y + 6, scale: 21, pitch: 0.24 }, 1.4);
    }
    kickArrow(ctx, cam, k) {
      if (k.ball) return; const L = 15, x = k.a * k.amp * L / k.dist, near = k.kind === 'onside' ? Math.abs(k.a) < 0.13 : k.soft && Math.abs(k.a * k.amp) < k.room, w = 0.36, len = Math.hypot(x, L), nx = L / len * w, ny = -x / len * w; const poly = (e, col) => { ctx.fillStyle = col; ctx.beginPath(); const q = (a, b) => { const p = cam.project(a, b, 0); return [p.x, p.y]; }; const pts = [[-nx * e, k.y + 1 - ny * e], [x * 0.86 - nx * e, k.y + 1 + L * 0.86 - ny * e], [x * 0.86 - nx * 2.7 * e, k.y + 1 + L * 0.86 - ny * 2.7 * e], [x * (0.96 + e * 0.05), k.y + 1 + L * (0.96 + e * 0.05)], [x * 0.86 + nx * 2.7 * e, k.y + 1 + L * 0.86 + ny * 2.7 * e], [x * 0.86 + nx * e, k.y + 1 + L * 0.86 + ny * e], [nx * e, k.y + 1 + ny * e]]; pts.forEach((p, i) => { const s = q(p[0], p[1]); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); }); ctx.closePath(); ctx.fill(); }; poly(1.5, INK); poly(1, near ? GO : k.kind === 'onside' ? '#ffffff' : '#ffd84d');
    }
    kickBall(ctx, cam, k) {
      const b = k.ball; if (!b) { const p = cam.project(0, k.y, 0.45); QB.players.drawBall(ctx, p.x, p.y, Math.max(6, p.s * 0.42), -Math.PI / 2, true); return; }
      const u = Math.min(b.t / b.T, 1.12), bend = u * u, x = b.x1 * u - (k.kind === 'onside' ? 0 : k.wind * (u - bend)), y = k.y + b.far * u, z = Math.max(0.3, 0.4 + 4 * b.H * u * (1 - u) + (k.kind === 'onside' ? Math.abs(Math.sin(u * 12)) * 0.7 : 4.6 * u)); if (cam.depth(x, y, z) < 2) return; const p = cam.project(x, y, z); const len = Math.max(11 * this.v.u, p.s * 0.5); k.tail = k.tail || []; k.tail.push([p.x, p.y]); if (k.tail.length > 14) k.tail.shift(); ctx.lineCap = 'round'; for (let i = 1; i < k.tail.length; i++) { const m = i / k.tail.length; ctx.strokeStyle = `rgba(255,255,255,${m * 0.6})`; ctx.lineWidth = len * 0.75 * m; ctx.beginPath(); ctx.moveTo(k.tail[i - 1][0], k.tail[i - 1][1]); ctx.lineTo(k.tail[i][0], k.tail[i][1]); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.arc(p.x, p.y, len * 1.5, 0, 7); ctx.fill(); QB.players.drawBall(ctx, p.x, p.y, len, this.v.t * 14, true);
    }
    kicked(k) {
      const m = this.m, v = this.v; let out;
      if (k.kind === 'onside') { const a = Math.abs(k.a), got = Math.random() < (a < 0.1 ? 0.62 : a < 0.25 ? 0.3 : 0.07); out = m.onside(got); } else {
        const x = k.a * k.amp + k.wind, off = Math.abs(x), room = k.room, good = off < room, post = Math.abs(off - room) < 0.1 * room; if (post) { S.play('doink'); v.fx.sparks(Math.sign(x) * 3.1, 110, 7, 10, '#ffe27a'); } out = k.kind === 'xp' ? m.extra(good) : m.kick(good); if (post) out.sub = good ? 'Off the post and in!' : 'Off the post.';
      }
      const good = out.tone === 'good'; if (this.kid) m.plain(out); this.app.keep(); hud.set(m); S.play(good ? 'first' : 'bad'); if (good) { S.swell(0.5, 1.8); S.play('whistle'); } else S.groan(0.5); v.hype = good ? 1 : 0.25; for (const p of v.men) if (p.look === this.us.look) { p.act = good ? 'cheer' : 'sad'; p.actT = 0; }
      v.fx.say(out.title, { sx: v.mx, sy: v.h * 0.32, size: 44 * Math.min(1.25, v.u), fill: good ? GO : HOT, still: true, d: 1.7 }); say('note', out.sub); const go = () => { this.tick = null; this.flow(); return true; }; this.after(0.4, () => { this.tapAny = go; }); this.after(1.9, go);
    }

    /* ---- the other team has it: Lucas works the crowd ---- */
    sideline() {
      const v = this.v, y = 38; this.P = null; v.play = null; S.music(null); S.crowd(0.4); v.fieldMarks = { plain: true }; v.men = [this.lucas({ x: 0, y, h: Math.PI - 0.12, act: 'idle' }), this.mate('B', { x: -2.7, y: y + 1.3, h: Math.PI + 0.2, act: 'idle' }), this.mate('X', { x: 2.7, y: y + 1.5, h: Math.PI - 0.25, act: 'idle' }), this.mate('Y', { x: -5.2, y: y + 3, h: Math.PI, act: 'idle' }), this.mate('Z', { x: 5.2, y: y + 3.1, h: Math.PI, act: 'idle' })];
      v.cut({ tx: 0, ty: y, scale: 40, pitch: 0.1, at: 0.6, f: 520 }); v.look({ scale: 43 }, 0.6);
    }
    drive(quick) {
      const m = this.m, s = m.s, nick = m.foe.nick.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()); this.sideline(); this.mode = 'drive'; this.noise = 0; this.loud = false; if (s.d) this.from = s.d.from;
      const strip = this.strip(), list = el('ul.plays', { 'aria-live': 'polite' }), fill = el('i'), bar = el('div.meter', { role: 'meter', 'aria-label': 'Noise', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0 }, fill), shout = button('btn.go', this.home ? 'Make some noise' : 'Fire up the bench', () => { if (performance.now() - (this.drum || -999) > 700) this.yell(); }, { disabled: true }), skip = button('btn.flat', 'Skip ahead', () => { S.play('tap'); this.rush(); });
      const down = el('span'); this.ui = { strip, list, fill, bar, shout, down, skip }; sheet(true, el('div.cap', null, el('h2', null, `${nick} have the ball`), down), strip.node, list, bar, el('div.row.lead', null, shout, skip)); this.stripSet();
      shout.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { this.drum = performance.now(); this.yell(); } }); /* two thumbs can drum on it */
      const v = this.v, at = v.wide ? 0.6 : clamp(($('sheet').offsetTop + 46 * v.u) / v.h, 0.4, 0.62); v.cut({ tx: 0, ty: 38, scale: 40, pitch: 0.1, at, f: 520 }); v.look({ scale: 43 }, 0.6); /* everybody stands on top of the panel */
      if (quick) this.rush(); else this.after(0.9, () => this.foeNext());
    }
    /* the field from above, their goal line on the left */
    strip() {
      const c = this.foe.look, n = svg('svg', { viewBox: '-10 0 120 22', class: 'strip', 'aria-hidden': 'true' }); n.append(svg('rect', { x: -10, y: 0, width: 10, height: 22, fill: QB.shade(c.jersey, -0.3) }), svg('rect', { x: 100, y: 0, width: 10, height: 22, fill: '#143a6b' })); for (let i = 10; i < 100; i += 10) n.append(svg('path', { d: `M${i} 0V22`, stroke: 'rgba(255,255,255,.35)', 'stroke-width': i === 50 ? 0.9 : 0.5 }));
      const path = svg('path', { d: '', stroke: c.trim === '#0b2545' ? '#fff' : '#ffffff', 'stroke-width': 1.7, fill: 'none', 'stroke-linecap': 'round' }), first = svg('path', { d: '', stroke: '#ffd84d', 'stroke-width': 0.9 }), ball = svg('ellipse', { cx: 0, cy: 11, rx: 2.9, ry: 1.9, fill: '#b5571f', stroke: '#071325', 'stroke-width': 0.8 }); n.append(first, path, ball); return { node: n, path, first, ball };
    }
    stripSet(p) {
      const d = this.m.s.d, u = this.ui; const at = d ? d.spot : p && p.from !== undefined ? Math.min(100, p.from + p.y) : 0; if (d) { u.strip.first.setAttribute('d', d.first < 100 ? `M${d.first} 0V22` : ''); u.down.textContent = this.kid ? `Try ${Math.min(4, d.down)} of 4` : `${['', '1st', '2nd', '3rd', '4th'][d.down] || ''} & ${d.first >= 100 ? 'goal' : Math.max(1, d.first - d.spot)}`; } else u.down.textContent = '';
      if (this.from === undefined || (d && !d.plays.length)) this.from = at; u.strip.path.setAttribute('d', `M${this.from} 11H${at}`); u.strip.ball.setAttribute('cx', clamp(at, -4, 104));
    }
    foeNext() {
      const s = this.m.s; if (s.step !== 'foe') return; const d = s.d, key = d.down >= 3 && !this.quickly;
      if (!key) { this.foeSnap(0); return; }
      /* third down: tap to get loud */
      this.loud = true; this.noise = 0.12; const soft = this.m.lv.assist >= 0.8; this.ui.shout.disabled = false; if (matchMedia('(hover: hover)').matches) this.ui.shout.focus({ preventScroll: true }); S.crowd(0.75); this.v.hype = 0.8; this.v.fx.say(this.kid ? 'TAP FAST! GET LOUD!' : d.down === 4 ? 'FOURTH DOWN!' : 'THIRD DOWN!', { sx: this.v.mx, sy: this.v.h * 0.2, size: 34 * Math.min(1.25, this.v.u), still: true, fill: '#ffd84d', d: 1.4 });
      this.tapAny = () => { this.yell(); return true; }; this.tick = real => { if (this.loud) { this.noise = Math.max(0, this.noise - real * (soft ? 0.1 : 0.3)); this.showNoise(); } }; this.after(soft ? 3.6 : 2.3, () => { this.loud = false; this.tapAny = null; this.ui.shout.disabled = true; const n = this.noise; this.foeSnap(n); });
    }
    yell() { if (!this.loud) return; this.noise = Math.min(1, this.noise + (this.m.lv.assist >= 0.8 ? 0.13 : 0.115)); this.showNoise(); S.play('clap', { v: 0.5 + this.noise * 0.6 }); S.crowd(0.7 + this.noise * 0.6); this.v.hype = 0.7 + this.noise * 0.6; const me = this.v.men[0]; me.act = this.noise > 0.65 ? 'cheer' : 'signal'; if (this.noise > 0.75) for (const p of this.v.men) p.act = 'cheer'; if (!this.v.fx.calm) this.v.jolt(0.16 + this.noise * 0.12); QB.buzz(8, this.d.buzz); }
    showNoise() { const u = this.ui; u.fill.style.transform = `scaleX(${this.noise})`; u.bar.setAttribute('aria-valuenow', Math.round(this.noise * 100)); }
    foeSnap(noise) {
      const m = this.m, p = m.foeSnap(noise), u = this.ui; this.app.keep(); const tag = p.y ? `${p.y > 0 ? '+' : '\u2212'}${Math.abs(p.y)}` : '', li = el('li' + (p.tone === 'good' ? '.good' : p.tone === 'bad' || p.big ? '.bad' : ''), null, el('span', null, this.kid ? QB.Match.plainPlay(p) : p.text), el('span', null, tag)); u.list.append(li); while (u.list.children.length > 3) u.list.firstChild.remove(); this.stripSet(p); hud.set(m); this.tick = null;
      const good = p.tone === 'good', me = this.v.men; S.play(p.kind === 'punt' || p.kind === 'fg' ? 'boot' : 'hit', { v: 0.45 }); if (good) { S.swell(p.end ? 0.6 : 0.3, 1.6); S.crowd(0.9); this.v.hype = 1; me.forEach((q, i) => { q.act = p.end ? ['cheer', 'flex', 'dance', 'cheer', 'cheer'][i] : i < 2 ? 'cheer' : 'idle'; q.actT = 0; }); } else { S.crowd(0.35); this.v.hype = 0.3; me.forEach((q, i) => { q.act = p.big || p.end === 'TD' ? (i % 2 ? 'sad' : 'idle') : 'idle'; }); if (p.end === 'TD' || p.big) S.groan(0.45); }
      if (p.extra) u.list.append(el('li', null, el('span', null, p.extra)));
      if (p.end) { this.driveOver(p); return; } if (p.step !== 'foe') { this.after(1, () => { this.from = undefined; this.flow(); }); return; } this.after(this.quickly ? 0.12 : 1.05, () => this.foeNext());
    }
    rush() { this.quickly = true; if (this.loud) { this.loud = false; this.tapAny = null; this.ui.shout.disabled = true; } this.timers.length = 0; if (this.m.s.step === 'foe') this.foeNext(); else this.flow(); }
    driveOver(p) {
      const v = this.v, W = { TD: ['THEY SCORE', HOT], FG: ['THREE FOR THEM', HOT], Punt: ['DEFENSE HOLDS', GO], Interception: ['INTERCEPTION!', GO], Fumble: ['OUR BALL!', GO], Downs: [this.kid ? 'WE STOPPED THEM!' : 'TURNOVER ON DOWNS', GO], 'Missed FG': ['NO GOOD!', GO], Safety: ['SAFETY!', GO], time: ['TIME RUNS OUT', '#ffffff'] }[p.end] || ['', '#fff']; v.fx.say(W[0], { sx: v.mx, sy: v.h * 0.2, size: 40 * Math.min(1.25, v.u), fill: W[1], still: true, d: 1.9, lane: 2 });
      if (p.end === 'TD' || p.end === 'FG') S.play('bad'); else if (p.end !== 'time') S.play('first'); this.from = undefined; const s = this.m.s, line = this.kid ? '' : p.end === 'TD' ? pick(QB.BOOTH.foeScore) : p.end === 'Punt' ? pick(QB.BOOTH.stop.filter(l => s.log[s.log.length - 1].n === 4 || !l.startsWith('Three'))) : ''; this.quickly = false; const go = () => { this.flow(); return true; };
      const next = button('btn.go', s.step === 'play' ? 'Take the field' : 'Continue', go, { disabled: true }); this.ui.shout.replaceWith(next); this.after(1.1, () => { next.disabled = false; }); /* fingers may still be drumming */ this.ui.skip.remove(); if (line) this.ui.list.append(el('li', null, el('span', null, line))); while (this.ui.list.children.length > 3) this.ui.list.firstChild.remove(); if (s.step === 'play') this.ui.down.textContent = this.kid ? 'Your turn!' : `Seattle at ${QB.Match.spotText(s.spot, this.foe.id)}`; this.after(1.1, () => { this.tapAny = go; });
    }

    /* ---- quarter breaks ---- */
    rest() {
      const m = this.m, s = m.s; this.P = null; this.v.play = null; this.mode = 'rest'; S.play('whistle', { two: true });
      if (s.brk === 1 || s.brk === 3) { const n = s.brk === 1 ? 'End of the 1st quarter' : 'End of the 3rd quarter'; this.v.fx.say(s.brk === 1 ? 'END OF 1ST' : 'END OF 3RD', { sx: this.v.mx, sy: this.v.h * 0.36, size: 40, still: true, d: 1.4 }); say('note', n); const go = () => { m.resume(); this.flow(); return true; }; this.after(0.4, () => { this.tapAny = go; }); this.after(1.7, go); return; }
      this.app.breakCard(m, () => { S.play('tap'); m.resume(); hud.show(true); this.flow(); });
    }
    finish() { const m = this.m; this.mode = 'final'; this.P = null; this.v.play = null; S.play('horn'); this.app.finalCard(m); }

    /* ---- rookie camp: three short reps, or two even shorter ones in Easy mode ---- */
    startCamp(done) { this.leave(); this.stage('sunset', null, QB.TEAMS[0]); this.camp = { i: 0, done, wait: null, tries: 0, kid: this.kid }; hud.show(false); this.campRep(); }
    campRep() {
      const c = this.camp, i = c.i; this.clear(); c.moved = c.seen = c.read = 0; c.warned = false; c.text = ''; const [id, def, los] = [['hitches', 'three', 30], ['keeper', 'man', 40], ['curls', 'three', 50]][i], call = QB.play(id); this.call = call; this.flip = false;
      const P = this.P = new QB.Play({ los, first: los + 10, call, level: c.kid ? 'easy' : 'rookie', skill: {}, foe: { rush: 1, back: 1, cover: 1, blitz: 0, zone: 1 }, def, lefty: this.d.lefty, num: this.d.num });
      if (c.kid && i === 1) P.men.filter(d => d.side === 'D' && !P.front.includes(d)).sort((a, b) => Math.abs(a.x) - Math.abs(b.x)).forEach((d, n) => { d.x = d.x0 = n ? (n % 2 ? 1 : -1) * (12 + n * 2) : 0; d.y = d.y0 = los + (n ? 24 + n * 3 : 9); }); /* one tackler, straight ahead */
      this.setLine(P, call); this.mode = 'line'; S.music(null); S.crowd(0.25);
      say('coach', (c.kid ? ['Practice 1 of 2: throwing. Tap Hike!', 'Practice 2 of 2: running. Tap Hike!'] : ['Rep 1 of 3: throwing. Tap Hike.', 'Rep 2 of 3: Lucas runs. Tap Hike.', 'Rep 3 of 3: a rusher gets loose.'])[i]);
      sheet(false, el('div.row', null, button('btn', c.kid ? 'Skip' : 'Skip camp', () => this.campDone()), button('btn.go', 'Hike', () => { this.hike(); for (const d of P.front) c.hold = true; }, { id: 'hike' })));
    }
    /* A line from the coach. The first time it appears, the play all but stops for as long as it takes to read. */
    teach(text) { const c = this.camp; if (c.text === text) return; c.text = text; c.said = c.said || {}; c.read = text && !c.said[text] ? 0.5 + text.split(' ').length * 0.35 : 0; c.said[text] = true; say('coach', text); }
    campRead(P, to, real) {
      const c = this.camp, s = this.touch.stick; if (this.mode !== 'live' || P.over) return to;
      if (!(c.read > 0)) { this.tapAny = null; return to; }
      c.read -= real; if (s && s.used && (P.phase === 'run' || c.i === 2)) c.read = Math.min(c.read, 0.3); /* the thumb is already at it */ this.tapAny = P.phase === 'air' ? () => true : null; /* a tap while reading is not the catch */ return Math.min(to, 0.02);
    }
    campPace(P, to, real) {
      const c = this.camp; if (this.mode !== 'live' || P.over) return to; const side = this.d.stick === 'left' ? 'left' : 'right';
      if (c.i === 0) {
        for (const d of P.front) d.hold = 99;
        if (P.phase === 'live' && P.t > 1.15 && !P.pending) {
          if (c.kid) { if (!P.best) P.suggest(true); if (!this.aim) { this.teach('Tap the glowing teammate to throw!'); return 0.02; } this.teach('Let go to throw!'); return 0.1; }
          if (!this.aim) { this.teach(this.touch.stick ? 'Not down there. Drag up here!' : this.d.aim === 'sling' ? 'Pull back up here, then let go.' : 'Drag up the field, then let go.'); return 0.02; } this.teach(this.aim.plan && this.aim.plan.lock ? 'Got it! Let go to throw.' : 'Move the ring onto a teammate.'); return 0.1;
        }
      }
      if (c.i === 1) {
        if (P.phase === 'run' && !c.seen && !c.warned) this.teach(c.kid ? 'Slide your thumb left or right to steer.' : 'Drag left or right to steer.');
        if (P.phase === 'run' && P.threat && P.pips > 0 && P.carrier.dodge <= 0 && c.seen < (c.kid ? 1 : 2)) { c.warned = true; if (P.threat.t < 0.2) { this.teach(c.kid ? 'Tap now to dodge!' : 'Green! Tap to dodge!'); return 0.015; } if (P.threat.t < 0.5) { this.teach(c.kid ? 'Here comes a tackler. Wait for green...' : 'A tackler! Wait for green...'); return c.kid ? 0.3 : 0.22; } }
      }
      if (c.i === 2) {
        P.front.forEach((d, i) => { d.hold = i === 1 ? 0.7 : 99; }); if (P.phase === 'live' && P.t > 1 && !P.pending) {
          if (P.stick.on) c.moved += real; if (c.moved < 0.5 && !this.aim) { this.teach(`Trouble! Hold the ${side} circle and slide away.`); return P.stick.on ? 0.55 : 0.03; } if (!this.aim) { this.teach('Good feet! Now tap a letter to throw.'); return 0.35; } }
      }
      return to;
    }
    campHear(e) {
      const c = this.camp; if (e.type === 'dodge' || e.type === 'perfect') { c.seen++; this.teach(c.kid ? 'You dodged it! The green dots are dodges left.' : c.seen === 1 ? 'Nice! Each dot is one dodge.' : 'Again! Keep going.'); }
      if (e.type === 'throw') this.teach(c.kid ? 'Great throw!' : 'Tap when the ring gets small.'); if (e.type === 'catch') this.teach(c.kid ? 'Caught! Slide your thumb to steer.' : 'Caught! Drag to steer.');
    }
    campOver(P, r) {
      const c = this.camp; this.mode = 'after'; S.play('whistle'); const ok = c.i === 1 ? c.seen > 0 || (!c.kid && (r.td || r.yards > 6)) : r.kind !== 'inc' && r.kind !== 'int' && r.type !== 'sack'; c.tries++;
      const last = c.i >= (c.kid ? 1 : 2); if (ok || c.tries >= (c.kid ? 2 : 3)) { S.play('first'); this.v.fx.say(c.kid && last ? 'READY TO PLAY!' : ok ? pick(['NICE!', 'THAT IS IT!', 'YES!']) : 'CLOSE ENOUGH', { sx: this.v.mx, sy: this.v.h * 0.36, size: 44, fill: GO, still: true, d: 1.4 }); c.i++; c.tries = 0; say('coach', ''); this.after(1.7, () => (last ? this.campDone() : this.campRep())); } else { say('coach', c.kid ? (c.i === 1 ? 'Stay in the middle this time!' : 'Good try! Once more.') : 'No harm done. Run it again.'); this.after(1.7, () => this.campRep()); }
    }
    campDone() { const c = this.camp, done = c && c.done; this.d.taught = true; this.app.career.save(); this.leave(); if (done) done(); }
  }
  QB.Game = Game;
}
