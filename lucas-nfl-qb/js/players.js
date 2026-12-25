/* Player figures. Each one is a small jointed puppet posed in 3D and inked as flat 2D shapes,
   so a single drawing routine covers every direction, stride, throw, catch and tumble.
   Local axes: r = the player's right, f = forward, u = up. One unit is one yard before SIZE. */
{
  const { clamp, lerp, damp, TAU, shade } = QB;
  const INK = '#071325';
  const SIZE = 1.5;            /* figures are drawn larger than life so they read on a phone */
  const HEAD = 0.36;

  /* ---- joints ---- */
  const N = 20;
  const [HIL, HIR, KNL, KNR, ANL, ANR, TOL, TOR, WAI, CHE, SHL, SHR, ELL, ELR, HAL, HAR, NEC, HEA, BAL, PEL] = Array.from({ length: N }, (_, i) => i);
  const Jr = new Float64Array(N), Jf = new Float64Array(N), Ju = new Float64Array(N);
  const X = new Float64Array(N), Y = new Float64Array(N), D = new Float64Array(N);
  const set = (j, r, f, u) => { Jr[j] = r; Jf[j] = f; Ju[j] = u; };

  /* Bend a two-part limb from joint a to a target, with the middle joint pushed toward (pr, pf, pu). */
  function limb(a, mid, end, tr, tf, tu, l1, l2, pr, pf, pu) {
    let dr = tr - Jr[a], df = tf - Jf[a], du = tu - Ju[a];
    let d = Math.sqrt(dr * dr + df * df + du * du) || 1e-6;
    const max = (l1 + l2) * 0.995, min = Math.abs(l1 - l2) + 0.02;
    const use = clamp(d, min, max);
    dr /= d; df /= d; du /= d;
    const k = (l1 * l1 - l2 * l2 + use * use) / (2 * use);
    const h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
    const dot = pr * dr + pf * df + pu * du;
    let qr = pr - dot * dr, qf = pf - dot * df, qu = pu - dot * du;
    const q = Math.sqrt(qr * qr + qf * qf + qu * qu) || 1e-6;
    qr /= q; qf /= q; qu /= q;
    set(mid, Jr[a] + dr * k + qr * h, Jf[a] + df * k + qf * h, Ju[a] + du * k + qu * h);
    set(end, Jr[a] + dr * use, Jf[a] + df * use, Ju[a] + du * use);
  }

  /* ---- pose state kept per player and eased toward its target ---- */
  const REST = {
    hip: 0.8, lean: 0.06, side: 0, twist: 0, tilt: 0, roll: 0, lift: 0, spin: 0, look: 0, nod: 0,
    lr: -0.42, lf: 0.08, lu: 0.86, rr: 0.42, rf: 0.08, ru: 0.86, /* hand targets */
    amp: 0, wide: 0.17, kick: 0, tuck: 0
  };
  const KEYS = Object.keys(REST);

  function makeBody(seed = 0) {
    const cur = Object.assign({}, REST);
    return { cur, to: Object.assign({}, REST), phase: (seed * 0.37) % 1, dr: 0, df: 1, breathe: seed, act: 'idle', t: 0 };
  }

  const hands = (o, lr, lf, lu, rr, rf, ru) => { o.lr = lr; o.lf = lf; o.lu = lu; o.rr = rr; o.rf = rf; o.ru = ru; };

  /* p: { x, y, z, vx, vy, h, act, actT, actD, ball ('carry' | 'hold' | null), reach: {x,y,z} | null, side: 1 | -1 } */
  function animate(p, dt) {
    const b = p.body, o = b.to, c = b.cur;
    Object.assign(o, REST);
    const sin = Math.sin(p.h), cos = Math.cos(p.h);
    const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    const vf = p.vx * sin + p.vy * cos, vr = p.vx * cos - p.vy * sin;
    const run = clamp(speed / 7.5, 0, 1.15);
    const arm = p.arm || 1; /* 1 throws right, -1 throws left */
    b.breathe += dt;
    const t = p.actT || 0, q = p.actD ? clamp(t / p.actD, 0, 1) : clamp(t, 0, 1);
    let ease = 16;

    if (speed > 0.25) {
      const k = 1 - Math.exp(-14 * dt);
      b.dr += (vr / speed - b.dr) * k; b.df += (vf / speed - b.df) * k;
      const stride = lerp(1.3, 3.5, clamp(speed / 9, 0, 1));
      b.phase = (b.phase + speed * dt / stride) % 1;
    }
    o.amp = speed > 0.25 ? clamp(0.3 + run * 0.75, 0, 1.05) : 0;
    o.hip = lerp(0.8, 0.76, run);
    o.lean = clamp(vf / 7.5, -0.6, 1) * 0.3 + 0.05;
    o.side = clamp(vr / 8, -1, 1) * 0.16;
    const swing = Math.sin(b.phase * TAU) * o.amp;
    if (speed > 0.6) {
      /* pumping arms: opposite arm to leg */
      hands(o, -0.36 + 0.1 * Math.max(0, -swing), 0.04 - swing * 0.42, 1.0 + 0.2 * Math.max(0, -swing) - 0.05 * swing,
        0.36 - 0.1 * Math.max(0, swing), 0.04 + swing * 0.42, 1.0 + 0.2 * Math.max(0, swing) + 0.05 * swing);
    } else {
      const br = Math.sin(b.breathe * 2.1) * 0.015;
      o.hip = 0.795 + br * 0.4;
      hands(o, -0.44, 0.06, 0.8 + br, 0.44, 0.06, 0.8 + br);
    }

    switch (p.act) {
      case 'set3':
        o.hip = 0.6; o.lean = 0.92; o.wide = 0.27; o.nod = -0.75; o.amp = 0;
        hands(o, -0.3, 0.42, 0.42, 0.12, 0.6, 0.08); ease = 10; break;
      case 'set2':
        o.hip = 0.68; o.lean = 0.45; o.wide = 0.22; o.nod = -0.35; o.amp = 0;
        hands(o, -0.32, 0.34, 0.62, 0.32, 0.34, 0.62); ease = 10; break;
      case 'split':
        o.hip = 0.72; o.lean = 0.42; o.nod = -0.32; o.amp = 0; o.kick = 0.3;
        hands(o, -0.36, 0.22, 0.66, 0.36, 0.26, 0.7); ease = 10; break;
      case 'gun':
        o.hip = 0.72; o.lean = 0.24; o.wide = 0.22; o.nod = -0.1; o.amp = 0;
        hands(o, -0.13, 0.42, 1.02, 0.13, 0.42, 1.02); ease = 10; break;
      case 'block': {
        const shove = Math.sin(b.breathe * 13 + p.seed) * 0.04;
        o.hip = 0.68; o.lean = 0.36; o.wide = 0.25; o.nod = -0.2; o.amp = Math.max(0.35, o.amp * 0.6);
        b.phase = (b.phase + dt * 1.6) % 1;
        hands(o, -0.2, 0.56 + shove, 1.22, 0.2, 0.56 - shove, 1.22); break;
      }
      case 'aim':
        o.twist = -0.55 * arm; o.lean = 0.0; o.hip = 0.77; ease = 18;
        if (arm > 0) hands(o, -0.16, 0.52, 1.36, 0.54, -0.1, 1.66); else hands(o, -0.54, -0.1, 1.66, 0.16, 0.52, 1.36);
        break;
      case 'throw': {
        ease = 40;
        const w = q < 0.35 ? 0 : (q - 0.35) / 0.65;
        const tr = lerp(0.5, -0.12, w), tf = lerp(-0.12, 0.66, Math.sin(Math.min(1, w * 1.25) * Math.PI * 0.5)), tu = lerp(1.72, 1.0, w * w);
        o.twist = lerp(-0.6, 0.6, w) * arm; o.lean = lerp(-0.05, 0.28, w); o.kick = 0.2;
        const lr = lerp(-0.18, -0.4, w), lf = lerp(0.5, 0.02, w), lu = lerp(1.38, 1.04, w);
        if (arm > 0) hands(o, lr, lf, lu, tr, tf, tu); else hands(o, -tr, tf, tu, -lr, lf, lu);
        break;
      }
      case 'reach': {
        ease = 24;
        if (p.reach) {
          const dx = (p.reach.x - p.x) / SIZE, dy = (p.reach.y - p.y) / SIZE, up = (p.reach.z - (p.z || 0)) / SIZE;
          let hr = dx * cos - dy * sin, hf = dx * sin + dy * cos, hu = clamp(up, 0.3, 2.1);
          const far = Math.sqrt(hr * hr + hf * hf);
          if (far > 0.62) { hr *= 0.62 / far; hf *= 0.62 / far; }
          hands(o, hr - 0.09, hf + 0.04, hu, hr + 0.09, hf + 0.04, hu);
          o.nod = hu > 1.5 ? 0.35 : -0.1; o.look = clamp(hr * 0.9, -0.7, 0.7);
        }
        break;
      }
      case 'stiff': {
        const s = p.actS || 1;
        if (s > 0) { o.rr = 0.72; o.rf = 0.36; o.ru = 1.26; } else { o.lr = -0.72; o.lf = 0.36; o.lu = 1.26; }
        o.side = -0.14 * s; ease = 30; break;
      }
      case 'truck':
        o.lean = 0.75; o.hip = 0.68; hands(o, -0.22, 0.34, 1.0, 0.22, 0.34, 1.0); ease = 26; break;
      case 'juke': {
        const s = p.actS || 1;
        o.side = 0.42 * s * Math.sin(q * Math.PI); o.hip = 0.7; o.wide = 0.3; ease = 30; break;
      }
      case 'spin':
        c.spin = QB.smooth(q) * TAU * (p.actS || 1); o.spin = c.spin; o.hip = 0.72;
        hands(o, -0.3, 0.3, 1.1, 0.3, 0.3, 1.1); break;
      case 'hurdle':
        o.tuck = Math.sin(q * Math.PI); o.lean = 0.35; ease = 26;
        hands(o, -0.6, 0.12, 1.4, 0.3, 0.3, 1.1); break;
      case 'lunge':
        o.tilt = lerp(0.35, 1.25, q); o.lean = 0.1; o.nod = 0.5; o.amp = 0.35; ease = 30;
        hands(o, -0.24, 0.4, 1.9, 0.24, 0.4, 1.9); break;
      case 'wrap':
        o.tilt = lerp(0.5, 1.4, q); o.lean = 0.15; ease = 20;
        hands(o, -0.2, 0.52, 1.2, 0.2, 0.52, 1.2); break;
      case 'dive':
        o.tilt = lerp(0.2, 1.45, Math.min(1, q * 1.7)); o.nod = 0.5; ease = 30; o.amp = 0.25;
        hands(o, -0.13, 0.42, 1.98, 0.13, 0.42, 1.98); break;
      case 'fall': {
        const s = p.actS || 1;
        o.tilt = 1.5 * s * QB.easeOut(Math.min(1, q * 1.3)); o.amp = 0.3 * (1 - q); o.tuck = 0.25; ease = 26;
        hands(o, -0.55, 0.3 * s, 1.3, 0.5, 0.2 * s, 1.2); break;
      }
      case 'down': {
        const s = p.actS || 1;
        o.tilt = 1.52 * s; o.tuck = 0.18; o.amp = 0;
        hands(o, -0.6, 0.25, 1.1, 0.5, 0.3, 1.15); break;
      }
      case 'whiff':
        o.tilt = 1.45 * QB.easeOut(q * 1.2); o.roll = 0.4 * (p.actS || 1) * q; o.amp = 0.6 * (1 - q); ease = 22;
        hands(o, -0.6, 0.5, 1.7, 0.6, 0.45, 1.75); break;
      case 'up':
        o.hip = 0.6 + 0.2 * q; o.lean = 0.7 * (1 - q); o.amp = 0; ease = 9;
        hands(o, -0.34, 0.4, 0.4 + 0.4 * q, 0.34, 0.4, 0.4 + 0.4 * q); break;
      case 'cheer': {
        const j = Math.abs(Math.sin(b.breathe * 5.4 + (p.seed || 0)));
        o.lift = j * 0.42; o.tuck = j * 0.2; o.nod = 0.25; ease = 20;
        hands(o, -0.52, 0.05, 1.95 + 0.1 * j, 0.52, 0.05, 1.95 + 0.1 * j); break;
      }
      case 'sky': /* one arm to the clouds */
        o.nod = 0.4; o.side = -0.06; ease = 12; o.lift = 0;
        if (arm > 0) hands(o, -0.42, 0.02, 0.86, 0.26, 0.12, 2.25); else hands(o, -0.26, 0.12, 2.25, 0.42, 0.02, 0.86);
        break;
      case 'flex': {
        const j = Math.sin(b.breathe * 9) * 0.03;
        o.hip = 0.74; o.wide = 0.26; ease = 14; hands(o, -0.52, 0.16, 1.7 + j, 0.52, 0.16, 1.7 + j); break;
      }
      case 'dance': {
        const j = Math.sin(b.breathe * 8.5);
        o.side = 0.2 * j; o.hip = 0.74 + 0.05 * Math.cos(b.breathe * 17); o.twist = 0.35 * j; o.wide = 0.24; ease = 20;
        hands(o, -0.4, 0.34 * j + 0.2, 1.25 + 0.25 * j, 0.4, -0.34 * j + 0.2, 1.25 - 0.25 * j); break;
      }
      case 'sad':
        o.nod = -0.6; o.lean = 0.24; o.hip = 0.78; ease = 6; hands(o, -0.34, 0.16, 0.74, 0.34, 0.16, 0.74); break;
      case 'knees': /* hands on knees */
        o.hip = 0.72; o.lean = 0.75; o.wide = 0.24; o.nod = -0.2; ease = 6; hands(o, -0.26, 0.4, 0.52, 0.26, 0.4, 0.52); break;
      case 'signal': /* touchdown signal */
        o.hip = 0.8; hands(o, -0.3, 0.02, 2.2, 0.3, 0.02, 2.2); ease = 12; break;
      case 'boot': {
        const w = q < 0.45 ? lerp(-0.6, -0.9, q / 0.45) : lerp(-0.9, 1.5, Math.min(1, (q - 0.45) / 0.3));
        o.kick = w; o.lean = q < 0.45 ? 0.2 : -0.12; o.amp = q < 0.3 ? o.amp : 0; ease = 34;
        hands(o, -0.62, 0.3, 1.2, 0.5, -0.4, 1.0); break;
      }
      case 'hike':
        o.hip = 0.56; o.lean = 1.05; o.wide = 0.27; o.nod = -0.6; o.amp = 0;
        hands(o, -0.28, 0.4, 0.42, 0.02, 0.42, 0.14); ease = 12; break;
    }

    if (p.ball === 'carry' && p.act !== 'reach') {
      if (arm > 0) { o.rr = 0.3; o.rf = 0.24; o.ru = 1.02; } else { o.lr = -0.3; o.lf = 0.24; o.lu = 1.02; }
    } else if (p.ball === 'hold') {
      hands(o, -0.1, 0.36, 1.2, 0.12, 0.34, 1.26);
    }
    if (p.lookAt !== undefined && p.lookAt !== null) o.look = clamp(QB.wrapAngle(p.lookAt - p.h), -1.1, 1.1);

    for (const k of KEYS) if (k !== 'spin') c[k] = damp(c[k], o[k], ease, dt);
    if (p.act !== 'spin') c.spin = 0;
  }

  /* Skeleton from the eased pose. */
  function build(p) {
    const b = p.body, c = b.cur, big = p.bulk || 1;
    const ph = b.phase, amp = c.amp;
    set(HIL, -0.15 * big, 0, c.hip); set(HIR, 0.15 * big, 0, c.hip); set(PEL, 0, 0, c.hip + 0.03);

    for (let side = 0; side < 2; side++) {
      const q = (ph + side * 0.5) % 1, s = side ? 1 : -1;
      let along, up;
      const stance = 0.42;
      if (q < stance) { along = lerp(0.4, -0.46, q / stance); up = 0.05; }
      else {
        const w = (q - stance) / (1 - stance);
        along = lerp(-0.46, 0.4, QB.smooth(w)); up = 0.05 + 0.5 * Math.sin(Math.PI * Math.pow(w, 0.8));
      }
      along *= amp; up = lerp(0.05, up, Math.min(1, amp));
      let fr = s * c.wide * big + along * b.dr * 0.7, ff = along * b.df, fu = up;
      if (c.tuck > 0.01) { fu += c.tuck * 0.36; ff += c.tuck * (side ? 0.26 : -0.1); }
      if (c.kick) {
        const isKick = (p.arm || 1) > 0 ? side === 1 : side === 0;
        if (isKick) { ff += Math.sin(c.kick) * 0.62; fu += (1 - Math.cos(c.kick)) * 0.5; } else ff -= 0.08;
      }
      limb(side ? HIR : HIL, side ? KNR : KNL, side ? ANR : ANL, fr, ff, fu, 0.42, 0.42, s * 0.16, 1, 0.1);
      const an = side ? ANR : ANL, point = clamp((fu - 0.05) * 1.6, 0, 1);
      set(side ? TOR : TOL, Jr[an] + s * 0.04, Jf[an] + 0.19, Ju[an] - 0.03 - point * 0.12);
    }

    /* upper body hangs off the hips */
    const cl = Math.cos(c.lean), sl = Math.sin(c.lean), ct = Math.cos(c.twist), st = Math.sin(c.twist);
    const up = (j, r, f, u) => {           /* point given relative to the hips, before leaning */
      const r2 = r * ct + f * st, f2 = f * ct - r * st;
      set(j, r2 + u * Math.sin(c.side), f2 * cl + u * sl, c.hip + u * cl - f2 * sl * 0.9);
    };
    up(WAI, 0, 0, 0.12); up(CHE, 0, 0, 0.42);
    up(SHL, -0.4 * big, 0, 0.55); up(SHR, 0.4 * big, 0, 0.55); up(NEC, 0, 0.02, 0.66);
    const hu = 0.93, hn = c.nod;
    up(HEA, 0, 0.05 - 0.1 * Math.sin(-hn) * -1 * 0.4, hu);

    /* hands are given in standing coordinates, then follow the lean */
    const hand = (r, f, u) => {
      const du = u - 0.8, r2 = r * ct + f * st, f2 = f * ct - r * st;
      return [r2 + du * Math.sin(c.side), f2 * cl + du * sl, c.hip + du * cl - f2 * sl * 0.9];
    };
    const low = c.lean > 0.7;
    let H = low ? [c.lr, c.lf, c.lu] : hand(c.lr, c.lf, c.lu);
    limb(SHL, ELL, HAL, H[0], H[1], H[2], 0.34, 0.36, -0.9, -0.55, -0.5);
    H = low ? [c.rr, c.rf, c.ru] : hand(c.rr, c.rf, c.ru);
    limb(SHR, ELR, HAR, H[0], H[1], H[2], 0.34, 0.36, 0.9, -0.55, -0.5);

    /* tumbles: rotate everything about the hips, then settle onto the turf */
    if (Math.abs(c.tilt) > 0.02 || Math.abs(c.roll) > 0.02) {
      const ca = Math.cos(c.tilt), sa = Math.sin(c.tilt), cr = Math.cos(c.roll), sr = Math.sin(c.roll);
      const drop = c.hip - lerp(c.hip, 0.24, clamp(Math.abs(Math.sin(c.tilt)), 0, 1));
      for (let j = 0; j < N; j++) {
        if (j === BAL) continue;
        const f = Jf[j], u = Ju[j] - c.hip;
        const f2 = f * ca + u * sa, u2 = u * ca - f * sa;
        const r2 = Jr[j] * cr + u2 * sr, u3 = u2 * cr - Jr[j] * sr;
        Jr[j] = r2; Jf[j] = f2; Ju[j] = Math.max(0.05, u3 + c.hip - drop);
      }
    }
  }

  /* ---- drawing ---- */
  const hullX = new Float64Array(16), hullY = new Float64Array(16), order = new Int32Array(16);
  function hull(ctx, n) { /* convex outline around the first n points of hullX/hullY */
    let k = 0;
    for (let i = 0; i < n; i++) order[i] = i;
    for (let i = 1; i < n; i++) {
      const v = order[i]; let j = i - 1;
      while (j >= 0 && (hullX[order[j]] > hullX[v] || (hullX[order[j]] === hullX[v] && hullY[order[j]] > hullY[v]))) { order[j + 1] = order[j]; j--; }
      order[j + 1] = v;
    }
    const out = hull.out;
    const cross = (a, b, c) => (hullX[b] - hullX[a]) * (hullY[c] - hullY[a]) - (hullY[b] - hullY[a]) * (hullX[c] - hullX[a]);
    for (let i = 0; i < n; i++) { while (k >= 2 && cross(out[k - 2], out[k - 1], order[i]) <= 0) k--; out[k++] = order[i]; }
    for (let i = n - 2, t = k + 1; i >= 0; i--) { while (k >= t && cross(out[k - 2], out[k - 1], order[i]) <= 0) k--; out[k++] = order[i]; }
    ctx.beginPath();
    for (let i = 0; i < k - 1; i++) { const v = out[i]; if (i) ctx.lineTo(hullX[v], hullY[v]); else ctx.moveTo(hullX[v], hullY[v]); }
    ctx.closePath();
  }
  hull.out = new Int32Array(34);

  const parts = [], partD = new Float64Array(12);

  function draw(ctx, cam, p, opt = {}) {
    build(p);
    const b = p.body, c = b.cur, look = p.look, big = p.bulk || 1;
    const base = cam.project(p.x, p.y, 0);
    const S = base.s * SIZE * (p.size || 1), gx = base.x, gy = base.y;
    if (gx < -S * 3 || gx > cam.w + S * 3 || gy < -S * 3 || gy > cam.h + S * 4) return;
    const tip = clamp(cam.pitch * 0.72, 0.12, 0.66), cp = Math.cos(tip), sp = Math.sin(tip);
    const h = p.h - cam.yaw + c.spin, sh = Math.sin(h), ch = Math.cos(h);
    const lift = ((p.z || 0) / SIZE + c.lift);
    const ink = Math.max(1, S * 0.052);
    const fine = S > 34, tiny = S < 9;

    for (let j = 0; j < N; j++) {
      const x = Jr[j] * ch + Jf[j] * sh, y = Jf[j] * ch - Jr[j] * sh, u = Ju[j] + lift;
      X[j] = gx + x * S; Y[j] = gy - (u * cp + y * sp) * S; D[j] = y * cp - u * sp;
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    const far = Math.sign(D[SHR] - D[SHL]) || 1; /* 1: right side is further away */
    const back = shade(look.pants, -0.2);

    const leg = (hi, kn, an, to, dark) => {
      const w = S * 0.25 * (0.75 + 0.25 * big);
      const mx = lerp(X[kn], X[an], 0.42), my = lerp(Y[kn], Y[an], 0.42);
      ctx.strokeStyle = INK; ctx.lineWidth = w + ink * 2;
      ctx.beginPath(); ctx.moveTo(X[hi], Y[hi]); ctx.lineTo(X[kn], Y[kn]); ctx.lineTo(X[an], Y[an]); ctx.stroke();
      /* shoe */
      ctx.lineWidth = S * 0.17 + ink * 2;
      ctx.beginPath(); ctx.moveTo(X[an], Y[an]); ctx.lineTo(X[to], Y[to]); ctx.stroke();
      ctx.strokeStyle = look.shoe; ctx.lineWidth = S * 0.17; ctx.stroke();
      ctx.strokeStyle = dark ? shade(look.socks, -0.2) : look.socks; ctx.lineWidth = w * 0.86;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(X[an], Y[an]); ctx.stroke();
      ctx.strokeStyle = dark ? back : look.pants; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(X[hi], Y[hi]); ctx.lineTo(X[kn], Y[kn]); ctx.lineTo(mx, my); ctx.stroke();
      if (!tiny) {
        ctx.strokeStyle = look.trim; ctx.lineWidth = Math.max(0.8, S * 0.055);
        const o = (hi === HIR ? 1 : -1) * w * 0.26 * ch;
        ctx.beginPath(); ctx.moveTo(X[hi] + o, Y[hi]); ctx.lineTo(X[kn] + o, Y[kn]); ctx.stroke();
      }
      if (fine) {
        ctx.strokeStyle = shade(look.pants, 0.35); ctx.lineWidth = w * 0.3;
        ctx.beginPath(); ctx.moveTo(X[kn] - w * 0.12, Y[kn] - w * 0.12); ctx.lineTo(X[kn] - w * 0.1, Y[kn] - w * 0.1); ctx.stroke();
      }
    };

    const arm = (sh1, el, ha, dark) => {
      const w = S * 0.2 * (0.7 + 0.3 * big);
      ctx.strokeStyle = INK; ctx.lineWidth = w + ink * 2;
      ctx.beginPath(); ctx.moveTo(X[sh1], Y[sh1]); ctx.lineTo(X[el], Y[el]); ctx.lineTo(X[ha], Y[ha]); ctx.stroke();
      ctx.strokeStyle = dark ? shade(p.skin, -0.18) : p.skin; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(X[sh1], Y[sh1]); ctx.lineTo(X[el], Y[el]); ctx.lineTo(X[ha], Y[ha]); ctx.stroke();
      if (p.sleeve && !tiny) {
        ctx.strokeStyle = p.sleeve; ctx.lineWidth = w * 0.98;
        ctx.beginPath(); ctx.moveTo(X[el], Y[el]); ctx.lineTo(lerp(X[el], X[ha], 0.72), lerp(Y[el], Y[ha], 0.72)); ctx.stroke();
      }
      const sx = lerp(X[sh1], X[el], 0.52), sy = lerp(Y[sh1], Y[el], 0.52);
      ctx.strokeStyle = dark ? shade(look.jersey, -0.22) : look.jersey; ctx.lineWidth = w * 1.22;
      ctx.beginPath(); ctx.moveTo(X[sh1], Y[sh1]); ctx.lineTo(sx, sy); ctx.stroke();
      if (!tiny) {
        ctx.strokeStyle = look.trim; ctx.lineWidth = w * 1.22; ctx.lineCap = 'butt';
        ctx.beginPath(); ctx.moveTo(lerp(X[sh1], X[el], 0.46), lerp(Y[sh1], Y[el], 0.46));
        ctx.lineTo(lerp(X[sh1], X[el], 0.64), lerp(Y[sh1], Y[el], 0.64)); ctx.stroke(); ctx.lineCap = 'round';
      }
      /* glove */
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(X[ha], Y[ha], S * 0.115 + ink, 0, TAU); ctx.fill();
      ctx.fillStyle = look.glove; ctx.beginPath(); ctx.arc(X[ha], Y[ha], S * 0.115, 0, TAU); ctx.fill();
      if (fine) {
        ctx.strokeStyle = shade(look.glove, -0.35); ctx.lineWidth = S * 0.02;
        const a = Math.atan2(Y[ha] - Y[el], X[ha] - X[el]);
        for (let i = -1; i < 2; i++) {
          ctx.beginPath(); ctx.moveTo(X[ha] + Math.cos(a + i * 0.6) * S * 0.03, Y[ha] + Math.sin(a + i * 0.6) * S * 0.03);
          ctx.lineTo(X[ha] + Math.cos(a + i * 0.5) * S * 0.1, Y[ha] + Math.sin(a + i * 0.5) * S * 0.1); ctx.stroke();
        }
      }
    };

    const torso = () => {
      /* hips */
      ctx.strokeStyle = INK; ctx.lineWidth = S * 0.36 * (0.8 + 0.2 * big) + ink * 2;
      ctx.beginPath(); ctx.moveTo(X[HIL], Y[HIL]); ctx.lineTo(X[HIR], Y[HIR]); ctx.stroke();
      ctx.strokeStyle = look.pants; ctx.lineWidth = S * 0.36 * (0.8 + 0.2 * big); ctx.stroke();
      /* jersey */
      const px = 0.12 * S * sh, py = -0.12 * S * ch * sp;
      hullX[0] = X[SHL] + px * 0.5; hullY[0] = Y[SHL] + py * 0.5; hullX[1] = X[SHR] + px * 0.5; hullY[1] = Y[SHR] + py * 0.5;
      hullX[2] = X[SHL] - px; hullY[2] = Y[SHL] - py; hullX[3] = X[SHR] - px; hullY[3] = Y[SHR] - py;
      hullX[4] = lerp(X[WAI], X[HIL], 0.8) + px * 0.6; hullY[4] = Y[WAI] + py * 0.6; hullX[5] = lerp(X[WAI], X[HIR], 0.8) + px * 0.6; hullY[5] = Y[WAI] + py * 0.6;
      hullX[6] = lerp(X[WAI], X[HIL], 0.8) - px * 0.6; hullY[6] = Y[WAI] - py * 0.6; hullX[7] = lerp(X[WAI], X[HIR], 0.8) - px * 0.6; hullY[7] = Y[WAI] - py * 0.6;
      hull(ctx, 8);
      const r = S * 0.3 * (0.75 + 0.25 * big);
      ctx.strokeStyle = ctx.fillStyle = INK; ctx.lineWidth = r + ink * 2; ctx.stroke();
      ctx.strokeStyle = ctx.fillStyle = look.jersey; ctx.lineWidth = r; ctx.stroke(); ctx.fill();
      if (!tiny) {
        /* belt line */
        ctx.strokeStyle = shade(look.jersey, -0.35); ctx.lineWidth = Math.max(1, S * 0.05);
        ctx.beginPath(); ctx.moveTo(X[HIL] - S * 0.1, Y[HIL] - S * 0.1 * cp); ctx.lineTo(X[HIR] + S * 0.1, Y[HIR] - S * 0.1 * cp); ctx.stroke();
      }
      /* shoulder yoke in the accent colour */
      ctx.strokeStyle = look.yoke; ctx.lineWidth = S * 0.2;
      const nx = lerp(X[NEC], X[CHE], 0.1), ny = lerp(Y[NEC], Y[CHE], 0.1);
      ctx.beginPath(); ctx.moveTo(X[SHL], Y[SHL] - S * 0.02);
      ctx.quadraticCurveTo(nx, ny - S * 0.03, X[SHR], Y[SHR] - S * 0.02); ctx.stroke();
      if (!tiny && look.cap) {
        ctx.fillStyle = look.cap;
        for (const j of [SHL, SHR]) { ctx.beginPath(); ctx.arc(X[j], Y[j], S * 0.095, 0, TAU); ctx.fill(); }
      }
    };

    const number = () => {
      const front = ch * cp - 0 < 0; /* chest faces the viewer */
      const face = Math.abs(ch);
      if (face < 0.22 || tiny || p.num === undefined) return;
      const s = front ? -1 : 1;
      const mx = lerp(X[CHE], X[WAI], 0.22) + (front ? 0.16 : -0.15) * S * sh, my = lerp(Y[CHE], Y[WAI], 0.22) - (front ? 0.16 : -0.15) * S * ch * sp;
      const k = S * (front ? 0.3 : 0.36) / 14;
      const ux = X[CHE] - X[WAI], uy = Y[CHE] - Y[WAI], ul = Math.sqrt(ux * ux + uy * uy) || 1;
      ctx.save();
      ctx.transform(s * ch * k, -s * sh * sp * k * -1 * -1, -ux / ul * k, -uy / ul * k, mx, my);
      const path = QB.letters.path(String(p.num));
      if (S > 16) { ctx.strokeStyle = look.numEdge; ctx.lineWidth = 4; ctx.stroke(path); }
      ctx.fillStyle = look.num; ctx.fill(path);
      ctx.restore();
    };

    const head = () => {
      const R = S * HEAD, hx = X[HEA], hy = Y[HEA];
      const yaw = h + c.look, sy = Math.sin(yaw), cy = Math.cos(yaw);
      /* tilt of the whole figure carries the face with it */
      const tl = c.tilt + c.lean * 0.5 - c.nod * 0.8, ctl = Math.cos(tl), stl = Math.sin(tl);
      /* unit axes of the head in view space: x right, y up on screen, w toward the viewer */
      const ax = (r, f, u) => {
        const f2 = f * ctl + u * stl, u2 = u * ctl - f * stl;
        const wx = r * cy + f2 * sy, wy = f2 * cy - r * sy;
        return [wx, u2 * cp + wy * sp, u2 * sp - wy * cp];
      };
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(hx, hy, R + ink, 0, TAU); ctx.fill();
      ctx.fillStyle = look.helmet; ctx.beginPath(); ctx.arc(hx, hy, R, 0, TAU); ctx.fill();
      if (S > 12) { /* soft lower shade and top light */
        ctx.fillStyle = shade(look.helmet, -0.28);
        ctx.beginPath(); ctx.arc(hx, hy, R, 0.25, Math.PI - 0.25); ctx.quadraticCurveTo(hx, hy + R * 0.55, hx + R * Math.cos(0.25), hy + R * Math.sin(0.25)); ctx.fill();
        ctx.fillStyle = shade(look.helmet, 0.3);
        ctx.beginPath(); ctx.ellipse(hx - R * 0.38, hy - R * 0.5, R * 0.26, R * 0.13, -0.6, 0, TAU); ctx.fill();
      }
      /* centre stripe over the crown */
      if (!tiny) {
        ctx.strokeStyle = look.stripe; ctx.lineWidth = R * 0.3; ctx.lineCap = 'butt';
        ctx.beginPath(); let pen = false;
        for (let i = 0; i <= 11; i++) {
          const a = lerp(0.62, 3.7, i / 11), v = ax(0, Math.cos(a), Math.sin(a));
          if (v[2] > 0.02) { const px = hx + v[0] * R * 0.97, py = hy - v[1] * R * 0.97; if (pen) ctx.lineTo(px, py); else { ctx.moveTo(px, py); pen = true; } } else if (pen) break;
        }
        ctx.stroke(); ctx.lineCap = 'round';
      }
      /* the team's mark on the side of the shell, wrapped onto the curve */
      if (S > 15 && look.mark) {
        for (const s of [-1, 1]) {
          const v = ax(s, 0, 0);
          if (v[2] < 0.12) continue;
          if (p.badge && fine) {
            const bx = hx + v[0] * R * 0.9, by = hy - v[1] * R * 0.9, bw = R * 0.95 * Math.max(0.3, v[2]);
            ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, R * 0.98, 0, TAU); ctx.clip();
            ctx.drawImage(p.badge, bx - bw / 2, by - R * 0.48, bw, R * 0.95); ctx.restore();
            continue;
          }
          for (const [ink2, pts] of QB.MARKS[look.mark]) {
            if (ink2 && !fine) continue;
            ctx.beginPath(); let pen = false;
            for (const [mf, mu] of pts) {
              const a = ax(s * Math.sqrt(Math.max(0.1, 1 - mf * mf - mu * mu)), mf, mu);
              if (a[2] < 0.03) continue;
              const px = hx + a[0] * R * 0.96, py = hy - a[1] * R * 0.96;
              if (pen) ctx.lineTo(px, py); else { ctx.moveTo(px, py); pen = true; }
            }
            ctx.fillStyle = ink2 ? look.helmet : (look.markColor || look.stripe); ctx.fill();
          }
        }
      }
      /* face opening */
      const mid = ax(0, 0.97, -0.24);
      if (mid[2] > -0.3) {
        const ring = (wide, high, drop, k) => {
          ctx.beginPath(); let pen = false;
          for (let i = 0; i < 14; i++) {
            const a = i / 14 * TAU, r = Math.sin(a) * wide, u = Math.cos(a) * high + drop;
            const f = Math.sqrt(Math.max(0.02, 1 - r * r - u * u)), v = ax(r, f, u);
            let vx = v[0], vy = v[1];
            if (v[2] < 0) { const m = Math.sqrt(vx * vx + vy * vy) || 1; vx /= m; vy /= m; }
            const px = hx + vx * R * k, py = hy - vy * R * k;
            if (pen) ctx.lineTo(px, py); else { ctx.moveTo(px, py); pen = true; }
          }
          ctx.closePath();
        };
        ring(0.74, 0.5, -0.24, 1); ctx.fillStyle = INK; ctx.fill();
        ring(0.64, 0.4, -0.25, 0.98); ctx.fillStyle = p.skin; ctx.fill();
        if (S > 13) {
          if (p.visor) {
            ring(0.68, 0.2, -0.02, 1.02); ctx.fillStyle = p.visor; ctx.fill();
          } else {
            for (const s of [-1, 1]) {
              const e = ax(s * 0.27, 0.95, -0.08);
              if (e[2] < 0.15) continue;
              ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(hx + e[0] * R, hy - e[1] * R, R * 0.15 * Math.max(0.5, e[2]), R * 0.13, 0, 0, TAU); ctx.fill();
              const g = ax(s * 0.25 + (p.gaze || 0), 0.95, -0.09);
              ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(hx + g[0] * R, hy - g[1] * R, R * 0.075, 0, TAU); ctx.fill();
              if (fine) {
                const l = ax(s * 0.44, 0.9, 0.12), m = ax(s * 0.1, 0.97, 0.06 - (p.fierce ? 0.05 : 0));
                ctx.strokeStyle = p.hair || '#1d130d'; ctx.lineWidth = R * 0.08;
                ctx.beginPath(); ctx.moveTo(hx + l[0] * R, hy - l[1] * R); ctx.lineTo(hx + m[0] * R, hy - m[1] * R); ctx.stroke();
              }
            }
          }
        }
        /* facemask */
        const bar = (u, wide, k) => {
          ctx.beginPath(); let pen = false;
          for (let i = 0; i <= 8; i++) {
            const a = lerp(-wide, wide, i / 8), v = ax(Math.sin(a) * 0.94, Math.cos(a), u);
            if (v[2] < -0.12) { pen = false; continue; }
            const px = hx + v[0] * R * k, py = hy - v[1] * R * k;
            if (pen) ctx.lineTo(px, py); else { ctx.moveTo(px, py); pen = true; }
          }
          ctx.stroke();
        };
        const lw = Math.max(1, R * 0.12);
        if (fine) { ctx.strokeStyle = INK; ctx.lineWidth = lw + ink; bar(-0.3, 1.05, 1.12); bar(-0.62, 0.95, 1.14); }
        ctx.strokeStyle = look.mask; ctx.lineWidth = lw;
        bar(-0.3, 1.05, 1.12);
        if (S > 13) {
          bar(-0.62, 0.95, 1.14);
          const a = ax(0, 1.0, -0.3), e = ax(0, 0.92, -0.64);
          if (a[2] > 0) { ctx.beginPath(); ctx.moveTo(hx + a[0] * R * 1.12, hy - a[1] * R * 1.12); ctx.lineTo(hx + e[0] * R * 1.14, hy - e[1] * R * 1.14); ctx.stroke(); }
        }
      }
    };

    /* the ball rides in the throwing hand, or tucked against the ribs */
    let ball = null;
    if (p.ball) {
      const hand = (p.arm || 1) > 0 ? HAR : HAL;
      let bx = X[hand], by = Y[hand], ang = 0.4;
      if (p.ball === 'hold' && p.act !== 'aim' && p.act !== 'throw') { bx = (X[HAL] + X[HAR]) / 2; by = (Y[HAL] + Y[HAR]) / 2; }
      if (p.act === 'aim') ang = -0.7 * (p.arm || 1);
      ball = () => drawBall(ctx, bx, by, S * 0.25, ang, S > 30);
    }

    /* paint far parts first */
    parts.length = 0;
    const add = (d, fn) => { let i = parts.length; parts.push(fn); partD[i] = d; while (i > 0 && partD[i - 1] < partD[i]) { const a = partD[i], f = parts[i]; partD[i] = partD[i - 1]; parts[i] = parts[i - 1]; partD[i - 1] = a; parts[i - 1] = f; i--; } };
    const dt0 = D[CHE];
    add((D[KNL] + D[ANL]) / 2 + 0.25, () => leg(HIL, KNL, ANL, TOL, far < 0));
    add((D[KNR] + D[ANR]) / 2 + 0.25, () => leg(HIR, KNR, ANR, TOR, far > 0));
    add(dt0 + 0.02, () => { torso(); number(); });
    const la = (D[ELL] + D[HAL]) / 2, ra = (D[ELR] + D[HAR]) / 2;
    add(la, () => arm(SHL, ELL, HAL, far < 0));
    add(ra, () => arm(SHR, ELR, HAR, far > 0));
    if (ball) add(((p.arm || 1) > 0 ? D[HAR] : D[HAL]) - (p.ball === 'carry' ? -0.04 : 0.06), ball);
    add(Math.min(D[HEA] - 0.12, dt0 - 0.05), head);
    for (let i = 0; i < parts.length; i++) parts[i]();
    if (opt.after) opt.after(gx, gy, S, X[HEA], Y[HEA]);
  }

  /* Football: a pointed oval with laces, `len` is half its length in pixels. */
  function drawBall(ctx, x, y, len, ang, fine) {
    const w = len * 0.62;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    const shape = k => { ctx.beginPath(); ctx.moveTo(-len * k, 0); ctx.quadraticCurveTo(0, -w * 1.5 * k, len * k, 0); ctx.quadraticCurveTo(0, w * 1.5 * k, -len * k, 0); ctx.closePath(); };
    shape(1); ctx.lineWidth = Math.max(1.4, len * 0.24); ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = '#9c4a22'; ctx.fill();
    ctx.fillStyle = '#c56a35'; ctx.beginPath(); ctx.ellipse(-len * 0.08, -w * 0.3, len * 0.5, w * 0.18, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(0.8, len * 0.11);
    ctx.beginPath(); ctx.moveTo(-len * 0.3, 0); ctx.lineTo(len * 0.3, 0);
    if (fine) for (let i = -2; i <= 2; i++) { ctx.moveTo(i * len * 0.13, -len * 0.1); ctx.lineTo(i * len * 0.13, len * 0.1); }
    ctx.stroke(); ctx.restore();
  }

  function shadow(ctx, cam, p, color) {
    const g = cam.project(p.x, p.y, 0), c = p.body.cur;
    const flat = Math.abs(Math.sin(c.tilt)), r = g.s * SIZE * (p.size || 1) * lerp(0.44, 0.75, flat);
    if (g.x < -60 || g.x > cam.w + 60 || g.y < -60 || g.y > cam.h + 80) return;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(g.x + r * 0.22, g.y + r * 0.04, r, r * Math.max(0.3, cam.sp * 0.62), 0, 0, TAU); ctx.fill();
  }

  QB.players = { animate, draw, shadow, drawBall, makeBody, SIZE, INK, topOf: 2.1 * SIZE };
}
