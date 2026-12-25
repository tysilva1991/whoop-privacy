/* Small moving things: dust, grass, confetti, sparks, rain, snow and shouted words. */
{
  const { clamp, lerp, TAU, easeBack } = QB;
  const INK = '#071325';
  const R = (a, b) => a + Math.random() * (b - a);

  class Fx {
    constructor() { this.bits = []; this.words = []; this.rain = []; this.flakes = []; this.calm = false; }
    clear() { this.bits.length = 0; this.words.length = 0; }

    /* everything on the field, half a turn round: see spun() in view.js */
    turn() { for (const b of this.bits) if (b.k !== 'conf') { b.x = -b.x; b.y = 100 - b.y; b.vx = -b.vx; b.vy = -b.vy; } for (const w of this.words) if (w.x !== undefined) { w.x = -w.x; w.y = 100 - w.y; } }
    add(b) { if (this.bits.length > (this.calm ? 60 : 220)) this.bits.shift(); this.bits.push(b); }
    /* world space: x, y on the turf, z up */
    dust(x, y, n = 6, col = 'rgba(232,238,220,.5)', v = 2) { if (this.calm) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = R(0, TAU), s = R(0.4, 1) * v; this.add({ k: 'dust', x, y, z: 0.15, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: R(0.4, 1.6), g: 2, r: R(0.14, 0.34), t: 0, d: R(0.35, 0.7), col }); } }
    turf(x, y, n, col, v = 4) { if (this.calm) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = R(0, TAU), s = R(0.3, 1) * v; this.add({ k: 'clod', x, y, z: 0.1, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: R(2, 6), g: 17, r: R(0.05, 0.13), t: 0, d: R(0.5, 0.9), col, a: R(0, TAU), w: R(-9, 9) }); } }
    sparks(x, y, z, n, col, v = 7) { if (this.calm) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = R(0, TAU), b = R(-0.6, 1), s = R(0.5, 1) * v; this.add({ k: 'spark', x, y, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6, vz: b * s, g: 5, r: 0.1, t: 0, d: R(0.22, 0.5), col }); } }
    ring(x, y, col, r1 = 3, d = 0.4) { this.add({ k: 'ring', x, y, z: 0, vx: 0, vy: 0, vz: 0, g: 0, r: r1, t: 0, d, col }); }
    /* screen space */
    confetti(w, h, n, cols) { if (this.calm) n = Math.ceil(n / 4); for (let i = 0; i < n; i++) this.add({ k: 'conf', sx: R(0, w), sy: R(-h * 0.35, -10), vx: R(-22, 22), vy: R(90, 210), r: R(4, 8), a: R(0, TAU), w: R(-7, 7), t: 0, d: R(3, 5.5), col: cols[i % cols.length] }); }

    /* shouted words float up from a point on the field (x, y, z) or sit at a screen point */
    say(str, o) { this.words = this.words.filter(w => w.lane !== (o.lane || 0)); this.words.push(Object.assign({ str, t: 0, d: 0.9, size: 22, fill: '#ffffff', lane: 0, slant: 0.18, tilt: this.calm ? 0 : R(-0.07, 0.07) }, o)); }

    step(dt, real) {
      for (let i = this.bits.length - 1; i >= 0; i--) {
        const b = this.bits[i], q = b.k === 'conf' ? real : dt; b.t += q; if (b.t > b.d) { this.bits.splice(i, 1); continue; }
        if (b.k === 'conf') { b.sx += (b.vx + Math.sin(b.t * 3 + b.a) * 26) * q; b.sy += b.vy * q; b.a += b.w * q; continue; }
        b.x += b.vx * q; b.y += b.vy * q; b.z += b.vz * q; b.vz -= b.g * q; if (b.z < 0.03) { b.z = 0.03; b.vz *= -0.3; b.vx *= 0.6; b.vy *= 0.6; } if (b.a !== undefined) b.a += b.w * q;
      }
      for (let i = this.words.length - 1; i >= 0; i--) { const w = this.words[i]; w.t += real; if (w.t > w.d) this.words.splice(i, 1); }
    }

    drawWorld(ctx, cam) {
      for (const b of this.bits) {
        if (b.k === 'conf') continue; if (cam.depth(b.x, b.y, b.z) < 2) continue;
        const u = b.t / b.d, p = cam.project(b.x, b.y, b.z);
        if (b.k === 'dust') { ctx.globalAlpha = (1 - u) * 0.8; ctx.fillStyle = b.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * b.r * (1 + u * 1.6), 0, TAU); ctx.fill(); } else if (b.k === 'clod') { ctx.globalAlpha = 1 - u * u; ctx.fillStyle = b.col; const r = Math.max(1.2, p.s * b.r); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(b.a); ctx.fillRect(-r, -r * 0.5, r * 2, r); ctx.restore(); } else if (b.k === 'spark') { ctx.globalAlpha = 1 - u; ctx.strokeStyle = b.col; ctx.lineWidth = Math.max(1.4, p.s * 0.12); const x = p.x, y = p.y, q = cam.project(b.x - b.vx * 0.05, b.y - b.vy * 0.05, b.z - b.vz * 0.05); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(q.x, q.y); ctx.stroke(); } else if (b.k === 'ring') { ctx.globalAlpha = 1 - u; ctx.strokeStyle = b.col; ctx.lineWidth = Math.max(1.5, p.s * 0.22 * (1 - u)); const r = p.s * b.r * QB.easeOut(u); ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * Math.max(0.28, cam.sp), 0, 0, TAU); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
    }
    drawScreen(ctx, cam) {
      for (const b of this.bits) {
        if (b.k !== 'conf') continue; ctx.globalAlpha = clamp((b.d - b.t) * 1.5, 0, 1); ctx.fillStyle = b.col; ctx.save(); ctx.translate(b.sx, b.sy); ctx.rotate(b.a); ctx.fillRect(-b.r, -b.r * 0.35 * Math.abs(Math.cos(b.a * 2)) - 0.8, b.r * 2, b.r * 0.7 * Math.abs(Math.cos(b.a * 2)) + 1.6); ctx.restore();
      }
      ctx.globalAlpha = 1;
      for (const w of this.words) {
        let x = w.sx, y = w.sy; if (w.x !== undefined) { const p = cam.project(w.x, w.y, w.z || 0); x = p.x; y = p.y; }
        const inn = clamp(w.t / 0.16, 0, 1), k = this.calm ? 1 : easeBack(inn), out = clamp((w.d - w.t) / 0.22, 0, 1), rise = w.still ? 0 : w.t * 26;
        const size = w.size, half = QB.letters.measure(w.str, size) / 2, edge = 12 + half; let s = k * lerp(0.92, 1, out); const fit = (cam.w - 26) / (half * 2 + size * 0.5); if (fit < 1) s *= fit;
        x = fit < 1 ? cam.w / 2 : clamp(x, edge, cam.w - edge); y = clamp(y - rise, (cam.top || 0) + 92 + size * Math.min(1, fit) * 0.6, cam.h - 40); /* never behind the scoreboard */
        ctx.save(); ctx.globalAlpha = out; ctx.translate(x, y); ctx.rotate(w.tilt); ctx.scale(s, s);
        QB.letters.draw(ctx, w.str, 0, 0, size, { align: 'center', middle: true, slant: w.slant, fill: w.fill, stroke: w.edge || INK, line: Math.max(4, size * 0.24), deep: size * 0.16, deepFill: INK }); ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    /* ---- weather, in screen space ---- */
    weather(ctx, cam, T, dt, time) {
      const w = cam.w, h = cam.h;
      if (T.rain) {
        const n = Math.round((this.calm ? 24 : 90) * T.rain * clamp(w * h / 330000, 0.7, 1.8)); while (this.rain.length < n) this.rain.push([Math.random(), Math.random(), R(0.6, 1.3)]); this.rain.length = n;
        ctx.strokeStyle = `rgba(220,238,248,${0.2 + 0.16 * T.rain})`; ctx.lineWidth = 1.2; ctx.beginPath();
        for (const d of this.rain) { d[1] += dt * 1.7 * d[2]; d[0] -= dt * 0.16 * d[2]; if (d[1] > 1.05) { d[1] = -0.05; d[0] = Math.random() * 1.15; } const x = d[0] * w, y = d[1] * h, l = 15 * d[2]; ctx.moveTo(x, y); ctx.lineTo(x + l * 0.16, y - l); }
        ctx.stroke();
        if (!this.calm) { ctx.strokeStyle = 'rgba(225,240,248,.3)'; ctx.beginPath(); const m = Math.round(9 * T.rain); for (let i = 0; i < m; i++) { const x = R(0, w), y = R(h * 0.3, h), r = R(2, 5) * (0.5 + y / h); ctx.moveTo(x + r, y); ctx.ellipse(x, y, r, r * 0.4, 0, 0, TAU); } ctx.stroke(); }
      }
      if (T.snow) {
        const n = this.calm ? 24 : 80; while (this.flakes.length < n) this.flakes.push([Math.random(), Math.random(), R(0.5, 1.6), R(0, TAU)]); this.flakes.length = n;
        ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.beginPath();
        for (const f of this.flakes) { f[1] += dt * 0.13 * f[2]; f[0] += Math.sin(time * 0.9 + f[3]) * dt * 0.05; if (f[1] > 1.03) { f[1] = -0.03; f[0] = Math.random(); } const x = f[0] * w, y = f[1] * h, r = 1.1 + f[2] * 1.3; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
        ctx.fill();
      }
      if (T.fog) { ctx.fillStyle = 'rgba(222,230,228,.09)'; for (let i = 0; i < 4; i++) { const x = ((time * (6 + i * 3) + i * 260) % (w + 520)) - 260, y = h * (0.2 + i * 0.12); ctx.beginPath(); ctx.ellipse(x, y, 240, 34 + i * 9, 0, 0, TAU); ctx.fill(); } }
    }
  }
  QB.Fx = Fx;
}
