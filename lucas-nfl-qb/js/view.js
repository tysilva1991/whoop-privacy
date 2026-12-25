/* Draws the game: camera moves, the field, everyone on it, and the marks that help you aim, run and catch. */
{
  const { clamp, lerp, damp, TAU } = QB;
  const INK = '#071325', GO = '#a8ff3e', WARN = '#ffd633', HOT = '#ff5a3c', ICE = '#d8f1ff';
  const pt = () => ({ x: 0, y: 0, s: 1, d: 1 }), A = pt(), B = pt(), LOW = 0.62;

  class View {
    constructor(canvas) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d', { alpha: false });
      this.cam = new QB.Camera(); this.fx = new QB.Fx(); this.men = []; this.play = null; this.stadium = null;
      this.t = 0; this.hype = 0.3; this.sharp = 1; this.slow = []; this.trial = null; this.cap = 0; this.tries = 0; this.teach = false;
      this.now = { tx: 0, ty: 20, scale: 16, pitch: 0.7, at: 0.72, yaw: 0, f: 560, tz: 0, mid: 0.5, side: 0.5 }; this.want = Object.assign({}, this.now); this.k = 5; this.shake = 0;
      this.aim = null; this.trail = []; this.extra = null; this.marks = true; this.routes = 0; this.dim = 0;
      this.resize();
    }

    resize() {
      const w = Math.max(200, this.canvas.clientWidth || innerWidth), h = Math.max(200, this.canvas.clientHeight || innerHeight);
      const c = this.canvas, dpr = Math.min(window.devicePixelRatio || 1, 2) * this.sharp, W = Math.round(w * dpr), H = Math.round(h * dpr); this.dpr = dpr; this.w = w; this.h = h;
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } /* this wipes the picture */ this.cam.size(w, h); this.u = clamp(Math.min(w / 390, h / 760), 0.7, 2.4);
    }
    /* Fewer pixels for phones that cannot keep up, but only if that helps. A phone in Low Power Mode draws 30 frames a second
       whatever the page does, and must not be left with a blurry picture for it. */
    pace(ms) {
      this.slow.push(ms); if (this.slow.length < 60) return; const mid = this.slow.sort((a, b) => a - b)[30], t = this.trial, set = v => { this.sharp = v; this.resize(); }; this.slow = [];
      if (t) {
        this.trial = null; const better = mid < t.mid * 0.8;
        if (t.half) { if (mid > 21) set(LOW); return; } /* the middle size was not enough after all */
        if (better) { this.trial = { half: true, mid }; set(0.8); return; }
        set(t.from); this.cap = t.mid; if (mid > 45) this.fx.calm = true; return;
      }
      if (this.cap && mid > this.cap * 0.8 && mid < this.cap * 1.3) return; this.cap = 0;
      if (mid > 21 && this.sharp > LOW && this.tries < 4) { this.tries++; this.trial = { from: this.sharp, mid }; set(LOW); } else if (mid > 26 && this.sharp <= LOW) this.fx.calm = true;
    }

    /* what the phone or the app lays over the top of the picture, in pixels */
    get top() { const t = performance.now(); if (!(t - this.topAt < 500)) { this.topAt = t; this.topPx = Math.max(0, parseFloat(getComputedStyle(document.getElementById('hud')).paddingTop) - 8 || 0); } return this.topPx; }

    /* ---- camera ---- */
    look(o, k) { Object.assign(this.want, o); if (k) this.k = k; }
    cut(o) { Object.assign(this.want, { yaw: 0, tz: 0, mid: 0.5 }, o); Object.assign(this.now, this.want); this.apply(); }
    apply() { const n = this.now, u = this.u; this.cam.cy = this.h * n.mid; this.cam.cx = this.w * n.side; this.cam.frame(n.tx, n.ty, n.scale * u, n.pitch, n.at, n.yaw, n.f * u, n.tz); }
    glide(dt) {
      const n = this.now, g = this.want; for (const q in g) n[q] = damp(n[q], g[q], q === 'tx' || q === 'ty' ? this.k * 1.5 : this.k, dt);
      this.shake = Math.max(0, this.shake - dt * 2.4); const a = this.fx.calm ? 0 : this.shake * this.shake * 13 * this.u; this.cam.ox = Math.sin(this.t * 61) * a; this.cam.oy = Math.cos(this.t * 53) * a * 0.8; this.apply();
    }
    /* on a phone held sideways the calls open in a panel on the right, so centre the field in what is left */
    lean(on) { this.leaning = on; this.want.side = on && this.w > this.h && this.h <= 520 ? (1 - Math.min(440, this.w * 0.52) / this.w) / 2 : 0.5; }
    get mx() { return this.w * this.want.side; }
    get wide() { return this.w > this.h * 1.15; }
    jolt(v) { this.shake = Math.min(1, Math.max(this.shake, v)); }

    /* ---- who is on the field ---- */
    dress(play, us, them, me, badge) {
      this.play = play; this.men = play.men; this.trail.length = 0;
      for (const p of play.men) {
        p.body = QB.players.makeBody(p.seed); const ours = p.side === (play.turned ? 'D' : 'O'); p.look = ours ? us : them;
        if (!p.skin) p.skin = QB.SKIN[(p.num * 7 + p.id) % QB.SKIN.length]; p.size = 1.14; p.badge = ours ? badge : null;
        if (play.turned ? p === play.lucas : p.role === 'QB') this.asMe(p, me); else { p.sleeve = p.num % 3 === 0; p.hair = p.num % 4; p.fierce = !ours; }
        for (let i = 0; i < 30; i++) QB.players.animate(p, 1 / 30);
      }
    }
    asMe(p, me) { p.num = me.num; p.skin = QB.SKIN[me.skin]; p.arm = me.lefty ? -1 : 1; p.visor = me.visor === 'dark' ? '#10151c' : me.visor === 'moss' ? '#8be02a' : me.visor === 'ice' ? '#7fd4ff' : null; p.sleeve = true; }
    /* a posed figure for title, sideline and celebration shots */
    figure(o) { const p = Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 0, h: Math.PI, act: 'idle', actT: 0, actD: 1, actS: 1, num: 7, skin: QB.SKIN[2], bulk: 1, size: 1, ball: null, arm: 1 }, o); p.body = QB.players.makeBody(o.seed || p.num); for (let i = 0; i < 30; i++) QB.players.animate(p, 1 / 30); return p; }

    /* On defense the play has its own yards, half a turn from the stadium's, so the rivals come down the screen: this is the same camera seen from in there. */
    spun() { const c = this.cam, o = this.other || (this.other = new QB.Camera()); for (const k of ['z', 'pitch', 'f', 'w', 'h', 'cx', 'cy', 'ox', 'oy']) o[k] = c[k]; o.x = -c.x; o.y = 100 - c.y; o.yaw = c.yaw + Math.PI; return o.ready(); }

    /* ---- one frame. dt is game time (slowed while aiming), real is wall time ---- */
    draw(dt, real) {
      this.cam = this.main || (this.main = this.cam); /* the stadium's own camera, even if the last picture broke off half way */
      this.cam.top = this.top; const { ctx, cam: base, stadium: st, play: P } = this, T = st.T, turned = !!(P && P.turned); this.t += real; this.glide(real); if (turned !== !!this.turned) { this.turned = turned; this.fx.turn(); } let cam = base;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); ctx.globalAlpha = 1;
      st.update(real, this.hype); ctx.fillStyle = '#0b1a2a'; ctx.fillRect(0, 0, this.w, this.h);
      st.drawSky(ctx, cam); st.drawStands(ctx, cam);
      const two = this.fieldMarks || {}; st.drawField(ctx, cam, two); if (turned) cam = this.cam = this.spun();
      if (P) this.turfMarks(P); if (this.extra && this.extra.turf) this.extra.turf(ctx, cam, this);
      const sh = `rgba(4,16,31,${T.shadow})`;
      for (const p of this.men) { QB.players.animate(p, dt); if (cam.depth(p.x, p.y) > 2) QB.players.shadow(ctx, cam, p, sh); }
      if (P) this.ballShadow(P, sh);
      st.drawPosts(ctx, base); st.drawPylons(ctx, base); if (two.los !== undefined && two.los !== null && !two.plain) st.drawChains(ctx, base, two.los, two.first);
      const order = this.men.filter(p => cam.depth(p.x, p.y) > 2).sort(turned ? (a, b) => a.y - b.y : (a, b) => b.y - a.y);
      for (const p of order) QB.players.draw(ctx, cam, p);
      if (P) this.ball(P); if (this.extra && this.extra.over) this.extra.over(ctx, cam, this);
      this.fx.drawWorld(ctx, cam); st.drawLight(ctx, base); this.fx.weather(ctx, base, T, real, this.t);
      if (P && this.marks) this.airMarks(P);
      if (this.dim > 0.01) { ctx.fillStyle = `rgba(4,14,28,${this.dim})`; ctx.fillRect(0, 0, this.w, this.h); }
      if (this.extra && this.extra.top) this.extra.top(ctx, cam, this);
      this.fx.drawScreen(ctx, cam); this.cam = base;
    }

    /* ---- marks painted on the grass ---- */
    turfMarks(P) {
      const { ctx, cam } = this; if (P.turned) { this.guardTurf(P); return; }
      if (P.phase === 'pre' && this.routes > 0.01) this.drawRoutes(P, this.routes);
      if (P.over || !this.marks) return;
      /* rings under Lucas's targets, or under whoever has the ball */
      if (P.phase === 'live' && !P.call.run) for (const k in P.elig) { const p = P.elig[k]; if (p.job !== 'stay') this.disc(p.x, p.y, 0.95, p.color, 0.5); }
      if (P.phase === 'live' && P.best && cam.depth(P.best.x, P.best.y) > 2) { const b = P.best, r = 1.5 + this.beat * 0.3, q = cam.project(b.x, b.y, 0, A); ctx.globalAlpha = 0.4; ctx.fillStyle = GO; ctx.beginPath(); ctx.ellipse(q.x, q.y, r * q.s, r * q.s * cam.sp, 0, 0, TAU); ctx.fill(); this.disc(b.x, b.y, r, GO, 1, 3.5); }
      const c = P.phase === 'run' ? P.carrier : P.phase === 'live' ? P.qb : null;
      if (c && c.side === 'O') {
        this.disc(c.x, c.y, 1.05, GO, 0.85);
        if (P.phase === 'run' || P.pips < P.maxPips) this.pips(c, P);
      }
      if (P.phase === 'air') {
        const b = P.ball, left = b.T - b.t, col = left < 0.2 ? GO : left < 0.42 ? WARN : '#ffffff'; this.disc(b.x1, b.y1, 0.7, col, 0.9);
        if (left < 1) this.disc(b.x1, b.y1, 0.8 + left * 4.2, col, 0.95, 3);
      }
    }
    /* Defense: a soft green spot under you, a dotted line where their quarterback looks, and a circle where the pass comes down. */
    guardTurf(P) {
      if (P.over || !this.marks) return; const { ctx, cam } = this, me = P.me, b = P.ball, lv = P.lv, spot = (x, y, r, col, a) => { if (cam.depth(x, y) < 2) return; const q = cam.project(x, y, 0, A); ctx.globalAlpha = a; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(q.x, q.y, r * q.s, r * q.s * cam.sp, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; };
      if (P.zoom) for (let i = 5; i > 0; i--) spot(me.trail[i * 4 - 4], me.trail[i * 4 - 3], 0.95 - i * 0.1, GO, 0.34 - i * 0.05); spot(me.x, me.y, 1.15, GO, 0.5); if (P.phase === 'ret') this.pips(me, P);
      const e = P.eye; if (e && P.phase === 'live') { const q = P.qb, far = Math.hypot(e.x - q.x, e.y - q.y), k = lv.kid ? 1 : Math.min(1, 9 / far), at = (u, o) => cam.project(lerp(q.x, e.x, u), lerp(q.y, e.y, u), 0, o), n = Math.max(3, Math.round(far * k / 1.7)), shift = this.fx.calm ? 0.5 : (this.t * 2.2) % 1; for (let i = 0; i < n; i++) { const u = (i + shift + 0.6) / n * k, p = at(u, A), r = Math.max(2.4, p.s * 0.21); ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(p.x, p.y, r + 2, r * 0.8 + 2, 0, 0, TAU); ctx.fill(); ctx.fillStyle = WARN; ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.8, 0, 0, TAU); ctx.fill(); } if (lv.kid) { this.disc(e.x, e.y, 1.35, INK, 0.8, 5); this.disc(e.x, e.y, 1.35, WARN, 1, 2.8); } }
      if (P.phase === 'air') { const left = b.T - b.t, near = P.near && !P.tapped, col = near && P.gold ? '#ffd84d' : near && left < 0.2 + lv.green ? GO : '#ffffff', r = Math.max(1.3, lv.reach); spot(b.x1, b.y1, r, col, 0.32); this.disc(b.x1, b.y1, r, INK, 0.7, 5.5); this.disc(b.x1, b.y1, r, col, 1, 3); if (left < 1.4) this.disc(b.x1, b.y1, r + left * 3.6, col, 0.95, 3); }
    }
    /* dodges left, as dots under whoever is running */
    pips(c, P) { const { ctx, cam } = this, g = cam.project(c.x, c.y, 0, A), n = P.maxPips, w = 7 * this.u, x0 = g.x - (n - 1) * w * 0.9, y = g.y + g.s * 1.05 + 5; for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.arc(x0 + i * w * 1.8, y, w * 0.52, 0, TAU); ctx.fillStyle = i < P.pips ? GO : 'rgba(7,19,37,.55)'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke(); } }
    /* One ring, always on the ball: white, yellow when it is close, green when a tap gets him. You wear the green arrow. */
    guardAir(P) {
      if (P.over || !this.marks) return; const { ctx, cam } = this, u = this.u, me = P.me, c = P.holder, b = P.ball, kid = P.lv.kid, tell = kid || this.teach, r = P.ring;
      if (r) this.closing(r.c, null, r.t, r.hot, tell); else if (P.phase === 'ret' && P.threat && me.dodge <= 0 && P.pips > 0) this.closing(me, P.threat.d, P.threat.t, P.threat.t < P.green, tell); else if (c && P.phase !== 'ret') { const g = cam.project(c.x, c.y, 1.5, A), k = g.s * (1.45 + this.beat * 0.12); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(g.x, g.y, k, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke(); }
      this.nib(me, GO, 10); if (kid || P.since < 1 || P.phase === 'pre') { const g = this.crown(me); QB.letters.draw(ctx, 'YOU', clamp(g.x, 30 * u, this.w - 30 * u), g.y - 34 * u, 17 * u, { align: 'center', middle: true, fill: '#ffffff', stroke: INK, line: 5 * u }); }
      if (P.phase === 'air' && P.prime && tell) { const g = cam.project(b.x1, b.y1, 1.5, A); this.shoutTap(g.x, g.y - g.s * 2.4, P.gold ? '#ffd84d' : GO); }
    }
    /* a small arrowhead bobbing over somebody's helmet */
    nib(p, col, size = 7.5) { const { ctx, u } = this, g = this.crown(p), r = size * u, y = g.y - 6 * u - (this.fx.calm ? 0 : Math.abs(Math.sin(this.t * 5)) * 3 * u); ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(g.x, y); ctx.lineTo(g.x + r, y - r * 1.25); ctx.lineTo(g.x - r, y - r * 1.25); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = col; ctx.fill(); }
    shoutTap(x, y, col = GO) { const u = this.u; QB.letters.draw(this.ctx, 'TAP!', clamp(x, 50 * u, this.w - 50 * u), Math.max(y, 118 * u + this.top), (25 + this.beat * 4) * u, { align: 'center', middle: true, fill: col, stroke: INK, line: 6 * u }); }
    /* The closing ring: tap as it reaches c. d is whoever is coming (null when that is you), t the time left. */
    closing(c, d, t0, near, tell) {
      const { ctx, cam } = this, u = this.u, g = cam.project(c.x, c.y, 1.5, A), base = g.s * 1.45, t = clamp(t0, 0, 0.75), r = base + t * 118 * u, col = near ? GO : t0 < 0.45 ? WARN : '#ffffff';
      ctx.strokeStyle = INK; ctx.lineWidth = 6.5; ctx.globalAlpha = clamp((0.78 - t0) * 4, 0, 1) * 0.8; ctx.beginPath(); ctx.arc(g.x, g.y, r, 0, TAU); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = near ? 4.4 : 3; ctx.stroke(); if (near) { ctx.globalAlpha *= 0.32; ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = 1; } /* filled when it is time, for eyes that cannot tell green from yellow */
      if (d) { const e = cam.project(d.x, d.y, 1.5, B), a = Math.atan2(e.y - g.y, e.x - g.x); ctx.fillStyle = near ? GO : HOT; ctx.beginPath(); ctx.moveTo(g.x + Math.cos(a) * (r - 9), g.y + Math.sin(a) * (r - 9)); ctx.lineTo(g.x + Math.cos(a + 0.2) * (r + 7), g.y + Math.sin(a + 0.2) * (r + 7)); ctx.lineTo(g.x + Math.cos(a - 0.2) * (r + 7), g.y + Math.sin(a - 0.2) * (r + 7)); ctx.closePath(); ctx.fill(); } ctx.globalAlpha = 1;
      if (near && tell) this.shoutTap(g.x, g.y - base - 40 * u);
    }
    /* a slow pulse for things that ask to be tapped */
    get beat() { return this.fx.calm ? 0.5 : 0.5 + 0.5 * Math.sin(this.t * 6.5); }
    disc(x, y, r, col, a, lw) { const { ctx, cam } = this; if (cam.depth(x, y) < 2) return; const p = cam.project(x, y, 0, A); ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = lw || Math.max(1.6, p.s * 0.13); ctx.beginPath(); ctx.ellipse(p.x, p.y, r * p.s, r * p.s * cam.sp, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }

    drawRoutes(P, a) {
      const { ctx, cam } = this; ctx.lineCap = ctx.lineJoin = 'round'; ctx.globalAlpha = a;
      const path = (pts, col, arrow = true) => {
        const q = pts.map(([x, y]) => { const p = cam.project(x, y, 0, A); return [p.x, p.y, p.s]; }); const w = Math.max(2.6, q[0][2] * 0.26);
        for (const [c, k] of [[INK, w + 3.4], [col, w]]) { ctx.strokeStyle = ctx.fillStyle = c; ctx.lineWidth = k; ctx.beginPath(); q.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); if (arrow) { const e = q[q.length - 1], f = q[q.length - 2], t = Math.atan2(e[1] - f[1], e[0] - f[0]), r = Math.max(6, e[2] * 0.62) + (c === INK ? 2.4 : 0); ctx.beginPath(); ctx.moveTo(e[0] + Math.cos(t) * r, e[1] + Math.sin(t) * r); ctx.lineTo(e[0] + Math.cos(t + 2.4) * r, e[1] + Math.sin(t + 2.4) * r); ctx.lineTo(e[0] + Math.cos(t - 2.4) * r, e[1] + Math.sin(t - 2.4) * r); ctx.closePath(); ctx.fill(); } else { const e = q[q.length - 1]; ctx.beginPath(); ctx.arc(e[0], e[1], w * 1.1, 0, TAU); ctx.fill(); } }
      };
      const run = P.call.run;
      if (run) {
        const c = P.elig[run.who] || P.qb, L = P.los, F = P.flip; const lane = run.lane * F;
        path(run.who === 'X' ? [[c.x, c.y], [0, L - 4.6], [lane, L - 1], [lane * 1.05, L + 9]] : run.who === 'Q' ? [[c.x, c.y], [lane, L - 0.5], [lane, L + 8]] : run.wide ? [[c.x, c.y], [lane * 0.75, L - 5], [lane * 1.05, L], [lane * 1.1, L + 9]] : [[c.x, c.y], [lane * 0.5, L - 1], [lane, L + 8]], GO);
      } else for (const k in P.elig) {
        const p = P.elig[k]; if (!p.path) continue; const pts = [[p.x, p.y]]; let left = 23;
        for (const [x, y] of p.path) { const l = pts[pts.length - 1], g = Math.hypot(x - l[0], y - l[1]); if (g >= left) { pts.push([l[0] + (x - l[0]) * left / g, l[1] + (y - l[1]) * left / g]); break; } pts.push([x, y]); left -= g; }
        path(pts, p.color, !p.stop);
      }
      ctx.globalAlpha = 1;
    }

    /* where the throw would come down */
    drawLanding(P) {
      const { ctx, cam } = this, a = this.aim, pl = a.plan; if (!pl) return; const col = a.cancel ? '#9fb2c2' : pl.lock ? pl.lock.color : '#ffffff'; const g = cam.project(pl.x, pl.y, 0, A), r = 1.25 * g.s;
      ctx.globalAlpha = 0.24; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(g.x, g.y, r, r * cam.sp, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(g.x, g.y, r, r * cam.sp, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.setLineDash(pl.lock ? [] : [6, 5]); ctx.lineDashOffset = -this.t * 26; ctx.stroke(); ctx.setLineDash([]);
      if (pl.lock) { /* a thread from the receiver to the spot */ const p = cam.project(pl.lock.x, pl.lock.y, 0, B); ctx.strokeStyle = col; ctx.globalAlpha = 0.7; ctx.lineWidth = 2; ctx.setLineDash([3, 6]); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(g.x, g.y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    }

    ballShadow(P, sh) { const b = P.ball; if (b.state === 'held' || b.state === 'spot') return; const { ctx, cam } = this; if (cam.depth(b.x, b.y) < 2) return; const g = cam.project(b.x, b.y, 0, A), r = g.s * 0.42; ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(g.x, g.y, r, r * cam.sp * 0.7, 0, 0, TAU); ctx.fill(); }

    ball(P) {
      const b = P.ball, { ctx, cam } = this; if (b.state === 'held') { this.trail.length = 0; return; }
      const z = b.state === 'spot' ? 0.35 : b.z; if (cam.depth(b.x, b.y, z) < 2) return; const p = cam.project(b.x, b.y, z, A), len = b.state === 'air' ? Math.max(6.5 * this.u, p.s * 0.5) : Math.max(4.5, p.s * 0.4); let ang = 0.5;
      if (b.state === 'air') {
        const du = 0.02, u = clamp(b.t / b.T, 0, 1), v = Math.min(1, u + du), q = cam.project(lerp(b.x0, b.x1, v), lerp(b.y0, b.y1, v), lerp(b.z0, b.z1, v) + 4 * b.H * v * (1 - v), B); ang = Math.atan2(q.y - p.y, q.x - p.x);
        this.trail.push([b.x, b.y, b.z, b.t]); while (b.t - this.trail[0][3] > (b.rocket ? 0.27 : 0.18) || b.t < this.trail[0][3]) this.trail.shift(); /* the same length on every screen, 30 or 120 frames a second */
        ctx.lineCap = 'round'; for (let i = 1; i < this.trail.length; i++) { const t = this.trail[i - 1], w = this.trail[i], m = i / this.trail.length, e = cam.project(t[0], t[1], t[2], B), ex = e.x, ey = e.y, f = cam.project(w[0], w[1], w[2], B); ctx.strokeStyle = b.rocket ? `rgba(255,${Math.round(120 + 110 * m)},60,${m * 0.85})` : `rgba(255,255,255,${m * 0.55})`; ctx.lineWidth = Math.max(1.5, f.s * 0.3 * m); ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(f.x, f.y); ctx.stroke(); }
      } else if (b.state === 'loose') { ang = this.t * 9; this.trail.length = 0; } else if (b.state === 'spot') ang = -Math.PI / 2;
      QB.players.drawBall(ctx, p.x, p.y, len, ang, len > 9);
    }

    /* just above a player's helmet, on screen */
    crown(p, out) { const g = this.cam.project(p.x, p.y, 0, out || A), t = clamp(this.cam.pitch * 0.72, 0.12, 0.66); g.y -= g.s * QB.players.SIZE * (2.2 * Math.cos(t) + (p.z || 0) * 0.5); return g; }

    /* ---- marks that float above everything ---- */
    airMarks(P) {
      const { ctx, cam } = this, u = this.u; if (P.turned) { this.guardAir(P); return; }
      const showing = P.phase === 'live' && !P.call.run && !P.over, pre = P.phase === 'pre' && this.routes > 0.4;
      if (this.aim && this.aim.plan) { this.drawLanding(P); if (!this.aim.cancel) this.drawArc(P); }
      if (showing || pre) for (const k in P.elig) {
        const p = P.elig[k]; if (P.call.run ? P.call.run.who !== k : p.job === 'stay') continue; const hot = showing && P.best === p, g = this.crown(p), r = (pre ? 11 : hot ? 17 : 12) * u, x = clamp(g.x, r + 5, this.w - r - 5), y = clamp(g.y - r - (hot ? 8 : 5), (hot ? 118 : 104) * Math.min(1, u) + (hot && this.teach ? 26 * u : 0) + this.top, this.h - 60); p.sx = x; p.sy = y; p.gx = cam.project(p.x, p.y, 1, B).x; p.gy = B.y;
        if (hot) { ctx.globalAlpha = 0.95 - this.beat * 0.55; ctx.strokeStyle = GO; ctx.lineWidth = 4 * u; ctx.beginPath(); ctx.arc(x, y, r + (7 + this.beat * 8) * u, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; if (this.teach) QB.letters.draw(ctx, 'TAP', x, y - r - 23 * u, 17 * u, { align: 'center', middle: true, fill: GO, stroke: INK, line: 5 * u }); }
        this.badge(x, y, r, p.letter, p.color, pre ? 1 : p.openness === undefined ? 0.5 : p.openness, this.aim && this.aim.plan && this.aim.plan.lock === p, pre);
      }
      if (pre && this.warn) for (const d of P.men) if (d.blitz) { const g = this.crown(d), s = 11 * u + Math.sin(this.t * 9) * 1.5; ctx.fillStyle = INK; ctx.beginPath(); g.y -= s; ctx.moveTo(g.x, g.y - s * 1.5); ctx.lineTo(g.x + s * 1.2, g.y + s * 0.6); ctx.lineTo(g.x - s * 1.2, g.y + s * 0.6); ctx.fill(); ctx.fillStyle = HOT; ctx.beginPath(); ctx.moveTo(g.x, g.y - s * 1.12); ctx.lineTo(g.x + s * 0.86, g.y + s * 0.4); ctx.lineTo(g.x - s * 0.86, g.y + s * 0.4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(g.x - 1.3, g.y - s * 0.52, 2.6, s * 0.5); ctx.fillRect(g.x - 1.3, g.y + s * 0.08, 2.6, 2.6); }
      if (P.phase === 'air' && P.target && !P.over) { const p = P.target, g = this.crown(p), r = 11 * u; this.badge(g.x, g.y - r - 5, r, p.letter, p.color, 1, true, true); }
      /* a pointer over whoever is carrying the ball */
      if (P.phase === 'run' && !P.over && P.carrier && P.carrier.side === 'O') this.nib(P.carrier, GO);
      /* the closing ring: tap as it reaches the runner */
      const th = P.threat, c = P.phase === 'run' ? P.carrier : P.qb;
      if (th && !P.over && c.dodge <= 0 && P.pips > 0) this.closing(c, th.d, th.t, th.t < 0.24 + (P.lv.window || 0) * 0.6, P.lv.kid);
    }

    badge(x, y, r, letter, col, open, big, plain) {
      const { ctx } = this; if (big) r *= 1.18; const solid = plain || open > 0.36;
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, r + 3.4, 0, TAU); ctx.fill();
      if (!plain) { ctx.strokeStyle = open > 0.6 ? GO : open > 0.3 ? WARN : HOT; ctx.lineWidth = 3; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.arc(x, y, r + 1.4, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(open, 0.08, 1)); ctx.stroke(); }
      ctx.fillStyle = solid ? col : '#22364d'; ctx.beginPath(); ctx.arc(x, y, r - 0.8, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(x, y); const k = r / 12.5; ctx.scale(k, k); ctx.fillStyle = solid ? INK : col; ctx.fill(QB.letters.path(letter)); ctx.restore();
    }

    drawArc(P) {
      const { ctx, cam } = this, a = this.aim, pl = a.plan, q = P.qb, n = Math.round(clamp(pl.d * 0.55, 9, 26)), col = pl.lock ? pl.lock.color : '#ffffff', side = q.arm || 1; const at = (u, o) => cam.project(lerp(q.x + 0.45 * side, pl.x, u), lerp(q.y + 0.4, pl.y, u), lerp(2.7, 1.2, u) + 4 * pl.H * u * (1 - u), o);
      const shift = (this.t * 1.1) % 1;
      for (let i = 0; i < n; i++) { const u = (i + shift) / n, p = at(u, A), r = Math.max(2, p.s * 0.16); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(p.x, p.y, r + 1.6, 0, TAU); ctx.fill(); ctx.fillStyle = pl.rocket ? '#ff9b3d' : col; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill(); }
      for (const u of a.risk || []) { const p = at(u, A), r = 5.5 * this.u; ctx.lineCap = 'round'; for (const [c, w] of [[INK, 6], [HOT, 3]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(p.x - r, p.y - r); ctx.lineTo(p.x + r, p.y + r); ctx.moveTo(p.x + r, p.y - r); ctx.lineTo(p.x - r, p.y + r); ctx.stroke(); } }
      const g = cam.project(pl.x, pl.y, 0, A), txt = `${Math.max(0, Math.round(pl.y - P.los))}`, s = 15 * this.u; QB.letters.draw(ctx, txt, clamp(g.x + 26 * this.u, 20, this.w - 26), g.y + 4, s, { align: 'left', middle: true, fill: '#fff', stroke: INK, line: 4 });
    }
  }
  QB.View = View; QB.TONE = { INK, GO, WARN, HOT, ICE };
}
