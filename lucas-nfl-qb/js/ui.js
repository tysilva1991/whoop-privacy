/* Buttons, scoreboard, play cards and touch. All text goes in as text, never as markup. */
{
  const { clamp } = QB;
  const NS = 'http://www.w3.org/2000/svg', $ = id => document.getElementById(id);

  /* el('button.btn.go', { onclick }, 'Play', child, ...) */
  function el(spec, props, ...kids) {
    const [tag, ...cls] = spec.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
    for (const k in props || {}) { const v = props[k]; if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); }
    for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
    return e;
  }
  function svg(tag, attrs, ...kids) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); for (const c of kids.flat()) if (c) e.append(c); return e; }
  const button = (cls, label, fn, props) => el('button.' + cls, Object.assign({ type: 'button', onclick: fn }, props), label);

  /* A phone makes a click only from a lone finger. With a thumb resting on the field, a button pressed by another finger is clicked from here. */
  {
    let p = null, did = null; const near = (e, q, r) => Math.hypot(e.clientX - q.x, e.clientY - q.y) < r;
    addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || e.isPrimary) return; const b = e.target.closest && e.target.closest('button'); p = b && !b.disabled ? { id: e.pointerId, b, x: e.clientX, y: e.clientY } : null; }, true);
    addEventListener('pointerup', e => { const q = p; if (!q || q.id !== e.pointerId) return; p = null; if (!q.b.isConnected || q.b.disabled || !near(e, q, 16)) return; did = { x: e.clientX, y: e.clientY, t: performance.now() }; q.b.click(); }, true);
    addEventListener('click', e => { if (did && e.isTrusted && performance.now() - did.t < 500 && near(e, did, 40)) { e.stopPropagation(); e.preventDefault(); } }, true); /* in case the browser clicks it as well */
  }

  const ICONS = { back: 'M14.5 5 7.5 12l7 7', tick: 'M5 12.5 10 17.5 19.5 7', cross: 'M6.5 6.5l11 11M17.5 6.5l-11 11', dot: 'M12 12h.01', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5' };
  function icon(name, col = 'currentColor', w = 3) { return svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: ICONS[name], fill: 'none', stroke: col, 'stroke-width': name === 'dot' ? 7 : w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', style: 'fill:none' })); }

  /* ---- a play drawn as a little chalkboard ---- */
  const KIND = { short: 'Short pass', medium: 'Medium pass', deep: 'Deep shot', run: 'Run', screen: 'Screen' }, EASY = { short: 'Short throw', medium: 'Medium throw', deep: 'Long throw', run: 'Run', screen: 'Sneaky throw' };
  function chalk(call, flip) {
    const F = flip ? -1 : 1, form = QB.FORMS[call.form], root = svg('svg', { viewBox: '-17 -21 34 32', 'aria-hidden': 'true' }), line = svg('path', { d: 'M-17 0H17', stroke: 'rgba(255,255,255,.5)', 'stroke-width': 0.7 });
    root.append(svg('path', { d: 'M-17-10H17M-17-20H17M-17 10H17', stroke: 'rgba(255,255,255,.16)', 'stroke-width': 0.6 }), line);
    const arrow = (pts, col, stop) => {
      root.append(svg('polyline', { points: pts.map(p => p[0].toFixed(1) + ',' + (-p[1]).toFixed(1)).join(' '), fill: 'none', stroke: col, 'stroke-width': 1.25, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      const e = pts[pts.length - 1], f = pts[pts.length - 2], a = Math.atan2(-(e[1] - f[1]), e[0] - f[0]); if (stop) root.append(svg('circle', { cx: e[0], cy: -e[1], r: 1.15, fill: col })); else { const q = (t, r) => `${(e[0] + Math.cos(a + t) * r).toFixed(1)},${(-e[1] + Math.sin(a + t) * r).toFixed(1)}`; root.append(svg('polygon', { points: `${q(0, 2.1)} ${q(2.3, 1.9)} ${q(-2.3, 1.9)}`, fill: col })); }
    };
    const run = call.run;
    for (const k in QB.MATES) {
      const x = form[k][0] * F, y = form[k][1], col = QB.MATES[k].color, s = Math.sign(x) || 1;
      if (!run && !QB.ROUTES[call.r[k]].block) {
        const R = QB.ROUTES[call.r[k]], pts = [[x, y]]; let px = x, py = y;
        for (const [dx, dy] of R.pts) { const tx = clamp(x + dx * s, -15.6, 15.6), ty = Math.min(y + dy, 18.4), full = y + dy; const t = full > 18.4 && full !== py ? (18.4 - py) / (full - py) : 1; pts.push([px + (tx - px) * t, py + (Math.min(full, 18.4) - py)]); px = tx; py = ty; if (t < 1 || py >= 18.4) break; } arrow(pts, col, R.stop);
      }
      root.append(svg('circle', { cx: x, cy: -y, r: 1.55, fill: col, stroke: '#071325', 'stroke-width': 0.55 }));
    }
    const qy = form.under ? -2.6 : -5.2;
    if (run) { const L = run.lane * F, from = run.who === 'Q' ? [0, qy] : run.who === 'X' ? [form.X[0] * F, form.X[1]] : [form.B[0] * F, form.B[1]]; arrow(run.who === 'X' ? [from, [0, -4.6], [L, -1], [L * 1.1, 11]] : run.wide ? [from, [L * 0.8, -5], [L * 1.1, 1], [L * 1.15, 11]] : [from, [L * 0.6, -1], [L, 11]], '#c8ff6a'); }
    for (const x of [-2.3, 0, 2.3]) root.append(svg('rect', { x: x - 1.05, y: 0.2, width: 2.1, height: 2.1, rx: 0.5, fill: '#e9eef2', stroke: '#071325', 'stroke-width': 0.45 }));
    root.append(svg('circle', { cx: 0, cy: -qy, r: 1.6, fill: '#a4ee35', stroke: '#071325', 'stroke-width': 0.55 }));
    return root;
  }
  const card = (call, flip, fn, kid, tip) => el('button.card.k-' + call.kind + (tip ? '.tip' : ''), { type: 'button', onclick: fn, 'data-play': call.id }, tip ? el('em', null, 'Good pick') : null, chalk(call, flip), el('span', null, el('b', null, call.name), el('i', null, (kid ? EASY : KIND)[call.kind])));

  /* ---- scoreboard ---- */
  const hud = {
    show(on) { $('hud').hidden = !on; },
    set(m) {
      const s = m.s, foe = m.foe; $('pts-us').textContent = s.us; $('pts-them').textContent = s.them; $('who-them').textContent = foe.id; $('hud-them').style.setProperty('--c', QB.shade(foe.look.jersey, -0.25)); $('hud-us').style.setProperty('--c', '#143a6b');
      $('hud-us').classList.toggle('has', s.poss === 'us'); $('hud-them').classList.toggle('has', s.poss !== 'us'); $('hud-q').textContent = m.quarterText(); $('hud-clock').textContent = s.ot ? 'Tied' : m.clockText(); $('hud-clock').parentElement.classList.toggle('late', !s.ot && s.clock <= 20);
      if (s.ot) $('hud-clock').textContent = s.us === s.them ? 'Tied' : s.us > s.them ? 'Lead' : 'Trail';
      const ours = s.poss === 'us'; const kid = m.lv.kid; const d = this.guard && s.step === 'foe' && s.d, go = d ? Math.max(1, d.first - d.spot) : 0;
      $('hud-down').textContent = s.step === 'final' ? 'Final' : s.step === 'onside' ? 'Kickoff' : s.step === 'try' ? (kid ? 'Kick for 1 more point' : 'After the touchdown') : ours ? (kid ? m.tryText : m.downText()) : d ? (kid ? `Their try ${Math.min(4, d.down)} of 4` : `${foe.id}: ${['', '1st', '2nd', '3rd', '4th'][Math.min(4, d.down)]} & ${d.first >= 100 ? 'goal' : go}`) : `${foe.city.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())} ball`;
      $('hud-spot').textContent = ['try', 'onside', 'final'].includes(s.step) ? '' : ours ? (kid ? m.goText : QB.Match.spotText(m.los(), foe.id)) : d ? (kid ? `${go} ${go === 1 ? 'yard' : 'yards'} to ${d.first >= 100 ? 'score' : 'go'}` : QB.Match.foeSpot(d.spot, foe.id)) : '';
      this.heat(s.heat);
    },
    clock(m, extra) { const s = m.s; if (s.ot) return; const c = Math.max(0, Math.ceil(s.clock - extra)); $('hud-clock').textContent = `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`; $('hud-clock').parentElement.classList.toggle('late', c <= 20); },
    heat(v) { const h = $('heat'); h.firstElementChild.style.transform = `scaleX(${v})`; h.classList.toggle('full', v >= 1); h.setAttribute('aria-valuenow', Math.round(v * 100)); }
  };

  const say = (id, text, sub) => { const n = $(id); n.classList.remove('low'); if (!text) { n.hidden = true; n.replaceChildren(); return; } n.replaceChildren(text, sub ? el('small', null, sub) : ''); n.hidden = false; };
  /* A panel that has just opened ignores taps for a moment: they were meant for what was there before. */
  const free = (s, ms) => { clearTimeout(s.free); s.free = setTimeout(() => s.classList.remove('held'), ms); }; let skipped = -9999; /* when a tap last skipped a result: more taps may follow */
  const hold = (s, on) => { clearTimeout(s.free); s.classList.toggle('held', on); if (on) { const t = performance.now(), more = t - skipped < 150; s.wait = more ? 600 : 300; s.till = t + (more ? 4000 : 1500); free(s, more ? 600 : 400); } };
  addEventListener('pointerdown', () => { for (const s of document.querySelectorAll('.held')) free(s, clamp(s.till - performance.now(), 0, s.wait)); }, true); /* still drumming: wait for a pause */
  const sheet = (solid, ...kids) => { const s = $('sheet'), was = !s.hidden && s.classList.contains('solid'); s.replaceChildren(...kids.flat().filter(Boolean)); s.classList.toggle('solid', !!solid); s.hidden = !kids.length; s.classList.remove('in'); if (kids.length) { void s.offsetWidth; s.classList.add('in'); } hold(s, !!solid && kids.length > 0 && !was); s.style.touchAction = solid && s.scrollHeight > s.clientHeight + 1 ? 'pan-y' : 'none'; document.body.classList.toggle('panel', !!solid && kids.length > 0); if (QB.ui.onpanel) QB.ui.onpanel(!!solid && kids.length > 0); return s; };
  const fits = () => { const s = $('screen'); s.toggleAttribute('data-fits', s.scrollHeight <= s.clientHeight + 1); }; /* nothing to scroll: the bottom buttons need no backing */
  const screen = (cls, ...kids) => { const s = $('screen'), was = !s.hidden; s.replaceChildren(...kids.flat().filter(Boolean)); s.className = cls || ''; s.hidden = !kids.length; s.scrollTop = 0; hold(s, kids.length > 0 && !was); document.body.classList.toggle('menu', kids.length > 0); fits(); return s; };

  /* ---- fingers, mouse and keys ----
     The first finger low on the stick side moves Lucas. Any other finger aims or taps. */
  class Touch {
    constructor(node, game) {
      this.g = game; this.stick = this.aim = null; this.on = new Map(); this.keys = {}; this.side = 'left'; /* on: every finger on the glass. stick and aim: the ones with a job */
      const on = (t, f) => node.addEventListener(t, f, { passive: false });
      on('pointerdown', e => { e.preventDefault(); try { node.setPointerCapture(e.pointerId); } catch (x) { /* gone already */ } this.down(e.pointerId, e.clientX, e.clientY); });
      on('pointermove', e => { if (e.buttons || e.pointerType !== 'mouse') this.move(e.pointerId, e.clientX, e.clientY); });
      for (const t of ['pointerup', 'pointercancel']) on(t, e => this.up(e.pointerId, t === 'pointercancel'));
      for (const t of ['touchstart', 'touchmove']) on(t, e => { if (e.cancelable) e.preventDefault(); }); /* iPhone: no magnifier, double-tap zoom or swipe back in the middle of a play */
      for (const t of ['touchend', 'touchcancel']) on(t, e => { if (!e.touches.length) for (const f of this.on.values()) setTimeout(() => { if (this.on.get(f.id) === f) this.up(f.id, true); }, 80); }); /* a finger the browser forgot about must not go on steering */
      node.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('touchstart', () => {}, { passive: true }); /* lets buttons show that they are pressed on iPhone */
      addEventListener('keydown', e => { if (e.target.closest && e.target.closest('button,input,select,#screen') && e.key !== 'Escape') { if (e.key !== ' ' && !e.key.startsWith('Arrow')) return; if (e.target.closest('button,input,select')) return; } this.key(e, true); });
      addEventListener('keyup', e => this.key(e, false)); addEventListener('blur', () => { this.keys = {}; this.drop(); });
    }
    drop() { this.stick = this.aim = null; this.on.clear(); this.g.aimEnd(true); }
    /* of all the fingers that are down, the one that slid last */
    get lead() { return [...this.on.values()].sort((a, b) => b.moved - a.moved)[0]; }
    /* a thumb that never left the glass goes on steering in the next snap */
    keep() { const f = this.lead; if (f && !this.stick) this.stick = Object.assign(f, { x0: f.x, y0: f.y, moved: 0, run: true, used: false, old: true }); }
    /* somebody else is under the thumb now: start from where it rests */
    recenter(same) { for (const f of this.on.values()) Object.assign(f, { x0: f.x, y0: f.y, moved: 0, own: !!same && (f.own || f.used), used: false, run: true }); } /* same: the thumb that steered goes on steering, and a tapping finger that slips does not take over */
    /* the ball is snapped with a finger already down: it goes to work from where it rests */
    settle(run) {
      const f = [...this.on.values()].find(f => this.zone(f.x, f.y)) || (run && !this.aim ? this.lead : null); if (f && !this.stick && f !== this.aim) this.stick = f; if (run && !this.stick) { this.stick = this.aim; this.aim = null; }
      for (const f of [this.stick, this.aim]) if (f) Object.assign(f, { x0: f.x, y0: f.y, moved: 0, far: 0, live: false, run, used: false, old: true }); /* old: lifting it is no tap */
    }
    zone(x, y) { const w = innerWidth, h = innerHeight, left = this.side === 'left' ? x < w * 0.46 : x > w * 0.54; return left && y > h * 0.66; }
    down(id, x, y) {
      const g = this.g, f = { id, x0: x, y0: y, x, y, t: performance.now(), moved: 0, far: 0, live: false, run: false, used: false }; this.on.set(id, f); if (g.tapAny) { skipped = performance.now(); if (g.tapAny(x, y)) return; } const P = g.P; if (!P) return;
      const s = this.stick; if (P.turned) { const busy = !!s && (s.used || !!s.own), now = busy || P.ripe; if (now) P.tap(); if (!busy) this.stick = Object.assign(f, { run: true, used: now }); return; } /* defense: one thumb does it all, and a tap at the right moment counts as soon as it lands */
      const run = P.phase === 'run' || P.phase === 'ret' || P.phase === 'air' || P.call.run;
      if (P.phase === 'air' && !P.over) { if (s || !this.zone(x, y) || P.ball.T - P.ball.t < 0.6) P.tap(); /* else a thumb getting ready to steer, not a catch */ if (!s) this.stick = Object.assign(f, { used: true }); return; }
      if (run) { if (s && (s.used || !this.zone(x, y) || this.zone(s.x0, s.y0))) { P.tap(); return; } this.stick = Object.assign(f, { run: true }); return; }
      if (this.zone(x, y) && !s) { this.stick = f; return; }
      if (!this.aim || !this.aim.live) this.aim = f;
    }
    move(id, x, y) {
      const P = this.g.P, a = this.aim, f = this.on.get(id) || (a && a.id === id ? a : null); let s = this.stick; if (!f) return; f.x = x; f.y = y; if (Math.hypot(x - f.x0, y - f.y0) > 11) f.moved = performance.now();
      /* Somebody is running and the finger that should steer is missing or only resting: the one that slides does it, whatever it was put down for. */
      if (f !== s && f.moved && P && !P.over && (P.turned || P.phase === 'run' || P.phase === 'ret' || P.phase === 'air') && (!s || (!s.own && Math.hypot(s.x - s.x0, s.y - s.y0) < 11))) { if (f === a) { this.aim = null; this.g.aimEnd(true); f.x0 = x; f.y0 = y; } s = this.stick = Object.assign(f, { run: true, used: true, old: true }); }
      if (s === f) { if (!s.used && Math.hypot(x - s.x0, y - s.y0) > 11) s.used = true; const R = 54, d = Math.hypot(x - s.x0, y - s.y0); if (d > R * 1.5) { s.x0 = x - (x - s.x0) / d * R * 1.5; s.y0 = y - (y - s.y0) / d * R * 1.5; } } else if (a === f) { a.far = Math.max(a.far, Math.hypot(x - a.x0, y - a.y0)); if (!a.live && a.far > 12) { a.live = true; this.g.aimStart(); } }
    }
    up(id, lost) {
      const s = this.stick, a = this.aim, t = performance.now(), P = this.g.P; this.on.delete(id);
      if (s && s.id === id && P && P.turned && P.lv.kid && P.prime && !lost) { this.stick = null; P.tap(); return; } /* Easy mode: letting go at the right moment counts too */
      if (s && s.id === id) { this.stick = null; const dx = s.x - s.x0, dy = s.y - s.y0, d = Math.hypot(dx, dy); if (P && !lost && !s.old && t - s.t < 260 && (d < 12 || t - s.t < 170) && !(s.used && d < 12)) { if (d >= 12) { const o = P.pad || P.stick; o.on = true; o.x = clamp(dx / 40, -1, 1); o.y = clamp(-dy / 40, -1, 1); } this.g.tapField(s.x, s.y, true); } }
      if (a && a.id === id) { this.aim = null; const tap = !lost && !a.old && (!a.live || (t - a.t < 420 && a.far < 30)); /* a thumb often rolls a little as it taps */ if (a.live) this.g.aimEnd(lost || tap); if (tap) this.g.tapField(a.x0, a.y0); }
    }
    key(e, on) {
      const k = e.key.toLowerCase(), g = this.g; if (on && k === 'escape') { g.app.pauseKey(); return; }
      const dir = { arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r', arrowup: 'u', w: 'u', arrowdown: 'd', s: 'd' }[k]; if (dir) { if (g.P) e.preventDefault(); this.keys[dir] = on; return; }
      if (!on || e.repeat) return; if (k === ' ' || k === 'enter') { if (g.keyGo()) e.preventDefault(); return; } const n = '1234'.indexOf(k); if (n >= 0) g.keyPass(['X', 'Z', 'Y', 'B'][n]);
    }
    /* put the current stick on the play */
    feed(P) {
      const o = P.pad || P.stick, s = this.stick, k = this.keys, kx = (k.r ? 1 : 0) - (k.l ? 1 : 0), ky = (k.u ? 1 : 0) - (k.d ? 1 : 0);
      if (s && (s.used || !s.run)) { let x = (s.x - s.x0) / 54, y = -(s.y - s.y0) / 54; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } o.x = x; o.y = y; o.on = m > 0.1; } else if (kx || ky) { const m = Math.hypot(kx, ky); o.x = kx / m; o.y = ky / m; o.on = true; } else { o.x = o.y = 0; o.on = false; }
    }
  }

  QB.ui = { $, el, svg, button, icon, chalk, card, KIND, hud, say, sheet, screen, fits, Touch };
}
