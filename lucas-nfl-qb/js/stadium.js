/* The place the game is played in: sky, stands, crowd, turf, paint, posts and weather light.
   Big pictures (crowd, sky) are painted once to spare canvases, then placed with the camera every frame. */
{
  const { clamp, lerp, TAU, shade, mix, alpha, Rng } = QB;
  const HALF = QB.FIELD.half, END = QB.FIELD.end;
  const SEAT0 = 27.4, SEAT1 = 47, SEATZ = 15; /* where the side stands start and how high they climb */

  /* One entry per kind of game day. turf: two mowing shades. */
  const THEMES = {
    sunset: { sky: ['#2b3a6b', '#8a5f8e', '#f29a72', '#ffd49a'], cloud: '#ffb48f', cloud2: '#c77f93', hill: '#5a5a8c', hill2: '#46507f', peak: '#ffd9c7', turf: ['#3f8c47', '#378040'], apron: '#2c5a45', dim: '#ff9a5c', dimA: 0.1, shadow: 0.34, crowd: 0.06, line: '#fff7ea', lamps: 0.6 },
    drizzle: { sky: ['#5d7384', '#8299a6', '#a9bcc4', '#cad6d9'], cloud: '#dbe4e6', cloud2: '#93a7b2', hill: '#6c8492', hill2: '#506b78', peak: '#e9f1f3', turf: ['#3d8658', '#357b50'], apron: '#31564b', dim: '#6d8796', dimA: 0.1, shadow: 0.2, crowd: 0.1, line: '#f3f8f6', lamps: 0.5, rain: 0.45, wet: 0.6 },
    night: { sky: ['#071429', '#0f2747', '#1d3f66', '#2f5d80'], cloud: '#244a70', cloud2: '#173456', hill: '#0f2743', hill2: '#0b1d35', peak: '#4d7599', turf: ['#2b7a50', '#246e47'], apron: '#173c3a', dim: '#07203f', dimA: 0.14, shadow: 0.36, crowd: 0.2, line: '#f2fbff', lamps: 1, stars: true },
    storm: { sky: ['#0b1626', '#16283b', '#2a4155', '#40596b'], cloud: '#2f485c', cloud2: '#1c3042', hill: '#14273a', hill2: '#0e1d2e', peak: '#4a6476', turf: ['#26704c', '#1f6343'], apron: '#163833', dim: '#0a2238', dimA: 0.2, shadow: 0.26, crowd: 0.24, line: '#e8f4f6', lamps: 1, rain: 1, wet: 1 },
    snow: { sky: ['#8fa4b8', '#aebfcd', '#cbd8e0', '#e3ebef'], cloud: '#f4f8fa', cloud2: '#b8c8d4', hill: '#92a8b8', hill2: '#738b9d', peak: '#ffffff', turf: ['#cfdde2', '#c3d3da'], apron: '#a9bcc6', dim: '#8fb0c8', dimA: 0.08, shadow: 0.2, crowd: 0.02, line: '#4f8f6a', lamps: 0.5, snow: 1 },
    fog: { sky: ['#8c9aa0', '#a3afb2', '#bac4c4', '#ced5d3'], cloud: '#dfe5e3', cloud2: '#a9b5b6', hill: '#93a1a5', hill2: '#7f8f94', peak: '#c9d1d1', turf: ['#4e8a5f', '#478057'], apron: '#4b6b61', dim: '#c4cfce', dimA: 0.14, shadow: 0.16, crowd: 0.1, line: '#f6faf8', lamps: 0.6, fog: 1 },
    desert: { sky: ['#2f7fb8', '#6fb1d3', '#f3cf9a', '#f7e2b8'], cloud: '#fff3dc', cloud2: '#e7b98c', hill: '#c98a62', hill2: '#a9684a', peak: '#e7b98c', turf: ['#5f9a45', '#568f3e'], apron: '#a9744d', dim: '#ffd27a', dimA: 0.08, shadow: 0.38, crowd: 0, line: '#fffdf2', lamps: 0 },
    glow: { sky: ['#1b1145', '#5a2380', '#d6447f', '#ff9d6b'], cloud: '#a53a8a', cloud2: '#5b2478', hill: '#2f1a5c', hill2: '#21124a', peak: '#a24b96', turf: ['#2d7f5e', '#267355'], apron: '#1d3a4c', dim: '#4a1a6a', dimA: 0.12, shadow: 0.34, crowd: 0.14, line: '#ffffff', lamps: 1 }
  };

  const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

  /* ---- crowd picture: rows of tiny fans, a few versions so they bob ---- */
  function crowdSheet(cols, rows, cell, colors, seed, frame, dark) {
    const c = make(cols * cell, (rows + 1) * cell), x = c.getContext('2d'), r = new Rng(seed);
    x.fillStyle = shade('#33475c', -0.35 - dark); x.fillRect(0, 0, c.width, c.height);
    const skins = ['#f0c39e', '#d89f72', '#b0764a', '#8a5632', '#5f3a22'];
    for (let j = 0; j < rows; j++) {
      const y = (j + 1) * cell;
      x.fillStyle = shade('#3d556c', -0.3 - dark); x.fillRect(0, y + cell * 0.42, c.width, cell * 0.16);
      for (let i = 0; i < cols; i++) {
        const roll = r.next(), skin = r.pick(skins), shirt = r.weighted(colors), hat = r.next(), up = r.next(), off = r.next();
        if (roll < 0.05) continue;
        const bob = Math.sin((off + frame / 3) * TAU) * cell * 0.13, px = (i + 0.5 + (j % 2) * 0.35) * cell, py = y - cell * 0.1 + bob;
        const s = shade(shirt, -dark), k = shade(skin, -dark);
        x.fillStyle = s; x.beginPath(); x.ellipse(px, py + cell * 0.32, cell * 0.36, cell * 0.36, 0, 0, TAU); x.fill();
        if (up < 0.3) {
          x.strokeStyle = s; x.lineWidth = cell * 0.17; x.lineCap = 'round'; x.beginPath();
          const w = Math.sin((off * 2 + frame / 3) * TAU) * cell * 0.12;
          x.moveTo(px - cell * 0.26, py + cell * 0.16); x.lineTo(px - cell * 0.38 + w, py - cell * 0.5);
          x.moveTo(px + cell * 0.26, py + cell * 0.16); x.lineTo(px + cell * 0.38 + w, py - cell * 0.5); x.stroke();
        }
        x.fillStyle = k; x.beginPath(); x.arc(px, py - cell * 0.14, cell * 0.24, 0, TAU); x.fill();
        x.fillStyle = hat < 0.45 ? shade(colors[0][0], -dark) : hat < 0.6 ? shade(colors[1][0], -dark) : shade('#2a1c14', -dark);
        x.beginPath(); x.arc(px, py - cell * 0.19, cell * 0.25, Math.PI, TAU); x.fill();
        if (up > 0.965) { /* a sign held overhead */
          x.fillStyle = shade('#f7f3e6', -dark); x.fillRect(px - cell * 0.6, py - cell * 1.0, cell * 1.2, cell * 0.62);
          x.fillStyle = shade(colors[0][0], -dark); x.fillRect(px - cell * 0.44, py - cell * 0.82, cell * 0.88, cell * 0.1); x.fillRect(px - cell * 0.44, py - cell * 0.64, cell * 0.6, cell * 0.1);
        }
      }
    }
    return c;
  }

  /* ---- sky, painted wide so the camera can swing ---- */
  function skySheet(T, seed, city) {
    const W = 1400, H = 620, hz = 470, c = make(W, H), x = c.getContext('2d'), r = new Rng(seed);
    const g = x.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, T.sky[0]); g.addColorStop(0.45, T.sky[1]); g.addColorStop(0.82, T.sky[2]); g.addColorStop(1, T.sky[3]);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (T.stars) for (let i = 0; i < 170; i++) { x.fillStyle = `rgba(230,244,255,${r.range(0.2, 0.9)})`; x.beginPath(); x.arc(r.range(0, W), r.range(0, 330), r.range(0.4, 1.4), 0, TAU); x.fill(); }
    const bank = (y, n, size, col, a) => {
      x.fillStyle = alpha(col, a);
      for (let i = 0; i < n; i++) {
        const cx = r.range(-80, W + 80), cy = y + r.range(-24, 24), w = size * r.range(0.6, 1.5);
        x.beginPath();
        for (let k = 0; k < 6; k++) { const q = k / 5 - 0.5, s = w * 0.2 * (1 - q * q * 2.4) + 7; x.ellipse(cx + q * w, cy - s * 0.4, s * 1.25, s * 0.72, 0, 0, TAU); }
        x.fill(); x.fillRect(cx - w * 0.5, cy - 2, w, 6);
      }
    };
    bank(150, 9, 240, T.cloud2, 0.55); bank(250, 10, 200, T.cloud, 0.5); bank(330, 9, 160, T.cloud, 0.6);
    /* the big mountain, with light on its left face */
    if (city !== 'flat') {
      const mx = 930, my = 236;
      x.fillStyle = T.hill;
      x.beginPath(); x.moveTo(mx - 330, hz); x.quadraticCurveTo(mx - 160, hz - 96, mx - 66, my + 26); x.quadraticCurveTo(mx - 34, my - 4, mx, my); x.quadraticCurveTo(mx + 34, my - 2, mx + 62, my + 30); x.quadraticCurveTo(mx + 170, hz - 84, mx + 350, hz); x.fill();
      x.fillStyle = T.peak;
      x.beginPath(); x.moveTo(mx - 118, my + 88); x.quadraticCurveTo(mx - 72, my + 34, mx - 58, my + 20); x.quadraticCurveTo(mx - 28, my - 4, mx, my); x.lineTo(mx + 10, my + 34); x.lineTo(mx - 10, my + 60); x.lineTo(mx + 2, my + 96); x.lineTo(mx - 34, my + 74); x.lineTo(mx - 52, my + 118); x.lineTo(mx - 78, my + 82); x.lineTo(mx - 104, my + 122); x.closePath(); x.fill();
      x.fillStyle = mix(T.peak, T.hill, 0.45);
      x.beginPath(); x.moveTo(mx, my); x.quadraticCurveTo(mx + 30, my - 2, mx + 54, my + 22); x.quadraticCurveTo(mx + 88, my + 62, mx + 108, my + 84); x.lineTo(mx + 82, my + 78); x.lineTo(mx + 70, my + 112); x.lineTo(mx + 44, my + 72); x.lineTo(mx + 28, my + 104); x.lineTo(mx + 2, my + 96); x.lineTo(mx - 10, my + 60); x.lineTo(mx + 10, my + 34); x.closePath(); x.fill();
    }
    x.fillStyle = T.hill2; x.beginPath(); x.moveTo(0, hz);
    for (let i = 0; i <= 28; i++) x.lineTo(i * W / 28, hz - 34 - 22 * Math.sin(i * 0.9) - r.range(0, 14));
    x.lineTo(W, H); x.lineTo(0, H); x.fill();
    /* towers downtown */
    const wall = mix(T.hill2, '#04101f', 0.25), lit = T.lamps > 0.55 ? '#ffe0a0' : mix(T.hill2, '#ffffff', 0.25);
    for (let i = 0; i < 26; i++) {
      const bx = 250 + i * 21 + r.range(-6, 6), bh = r.range(30, 108) * (1 - Math.abs(i - 13) / 24), bw = r.range(13, 25);
      x.fillStyle = shade(wall, r.range(-0.12, 0.05)); x.fillRect(bx, hz - 18 - bh, bw, bh + 24);
      if (r.chance(0.3)) x.fillRect(bx + bw * 0.4, hz - 30 - bh, 2, 14);
      x.fillStyle = alpha(lit, 0.7);
      for (let yy = hz - 12 - bh; yy < hz - 24; yy += 6) for (let xx = bx + 3; xx < bx + bw - 3; xx += 5) if (r.chance(0.3)) x.fillRect(xx, yy, 2, 2.6);
    }
    /* evergreens in front */
    x.fillStyle = mix(T.hill2, '#0a2a22', 0.55);
    if (city !== 'flat') for (let i = 0; i < 150; i++) { const tx = i * W / 150 + r.range(-4, 4), th = r.range(16, 36); x.beginPath(); x.moveTo(tx, hz - th + 6); x.lineTo(tx + th * 0.27, hz + 12); x.lineTo(tx - th * 0.27, hz + 12); x.fill(); }
    x.fillRect(0, hz + 6, W, H - hz);
    return { c, W, H, hz };
  }

  /* ---- polygons on or above the turf, cut off cleanly in front of the lens ---- */
  const NEAR = 0.9;
  const va = [], vb = [];
  function facet(ctx, cam, pts) { /* pts: flat list x,y,z,... ; adds a closed path */
    va.length = 0; vb.length = 0;
    const n = pts.length / 3;
    for (let i = 0; i < n; i++) {
      const dx = pts[i * 3] - cam.x, dy = pts[i * 3 + 1] - cam.y, dz = pts[i * 3 + 2] - cam.z;
      const rx = dx * cam.cyaw - dy * cam.syaw, ry = dx * cam.syaw + dy * cam.cyaw;
      va.push(rx, ry * cam.sp + dz * cam.cp, ry * cam.cp - dz * cam.sp);
    }
    for (let i = 0; i < n; i++) {
      const a = i * 3, b = ((i + 1) % n) * 3, da = va[a + 2], db = va[b + 2];
      if (da >= NEAR) vb.push(va[a], va[a + 1], da);
      if ((da >= NEAR) !== (db >= NEAR)) { const t = (NEAR - da) / (db - da); vb.push(lerp(va[a], va[b], t), lerp(va[a + 1], va[b + 1], t), NEAR); }
    }
    if (vb.length < 9) return false;
    for (let i = 0; i < vb.length; i += 3) {
      const s = cam.f / vb[i + 2], px = cam.cx + vb[i] * s + cam.ox, py = cam.cy - vb[i + 1] * s + cam.oy;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
    return true;
  }
  const slab = (ctx, cam, x0, y0, x1, y1, z = 0) => facet(ctx, cam, [x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z]);
  const fillSlab = (ctx, cam, x0, y0, x1, y1, col, z) => { ctx.fillStyle = col; ctx.beginPath(); slab(ctx, cam, x0, y0, x1, y1, z); ctx.fill(); };

  const pa = { x: 0, y: 0, s: 1, d: 1 }, pb = { x: 0, y: 0, s: 1, d: 1 }, pc = { x: 0, y: 0, s: 1, d: 1 };

  /* Place a picture on something wide that faces the camera, such as the far stand. Cut into rows, because every point of a row is
     equally far away and so the pieces meet exactly. low and high: [y, z] of its bottom and top edges. */
  function rise(ctx, cam, img, x0, x1, low, high, n) {
    const h = img.height / n;
    for (let i = 0; i < n; i++) {
      const a = 1 - (i + 1) / n, b = 1 - i / n, y0 = lerp(low[0], high[0], a), z0 = lerp(low[1], high[1], a), y1 = lerp(low[0], high[0], b), z1 = lerp(low[1], high[1], b);
      if (cam.depth(0, y0, z0) < 2.5 || cam.depth(0, y1, z1) < 2.5) continue;
      const m = cam.project(x0, (y0 + y1) / 2, (z0 + z1) / 2, pa), left = m.x, wide = (x1 - x0) * m.s, foot = cam.project(x0, y0, z0, pb).y, top = cam.project(x0, y1, z1, pc).y;
      if (foot < 0 || top > cam.h || foot <= top) continue;
      ctx.drawImage(img, 0, i * h, img.width, h, left, top, wide, foot - top + 0.7);
    }
  }

  /* Letters painted flat on the ground. dir: unit vector the text runs along; top: unit vector its tops point to. */
  function turfText(ctx, cam, str, x, y, size, dir, top, gap = 1.5) {
    const L = QB.letters, w = L.measure(str, size, gap), k0 = size / 14;
    L.each(str, size, gap, (c, pen, k) => {
      const pts = [];
      for (const [gx, gy] of c) {
        const a = (pen + gx) * k0 - w / 2, b = size / 2 - gy * k0;
        pts.push(x + dir[0] * a + top[0] * b, y + dir[1] * a + top[1] * b, 0);
      }
      facet(ctx, cam, pts);
    });
  }

  class Stadium {
    /* o: theme, host (a team), guest (a team), seed, badge (canvas or null), home (Seattle is hosting) */
    constructor(o) {
      const T = this.T = Object.assign({}, THEMES[o.theme] || THEMES.sunset);
      this.name = o.theme; this.host = o.host; this.guest = o.guest; this.badge = o.badge || null; this.home = o.home;
      this.t = 0; this.hype = 0.3;
      this.o = o; this.paint();
      const r = new Rng(77);
      this.tufts = Array.from({ length: 900 }, () => [r.range(-HALF, HALF), r.range(-END, 110), r.range(0.15, 0.42)]);
      this.pools = Array.from({ length: 34 }, () => [r.range(-HALF + 2, HALF - 2), r.range(-6, 106), r.range(0.7, 2.4), r.range(0.4, 0.9)]);
      this.drifts = Array.from({ length: 40 }, () => [r.range(-HALF, HALF), r.range(-8, 108), r.range(1, 3.4), r.range(0.5, 1.2)]);
      this.flash = [];
    }
    /* the pictures drawn once and used every frame. Done again after a long absence, because phones may throw them away in the background. */
    paint() {
      const { o, T } = this, h = o.host.look, fans = [[h.jersey, 5], [h.cap || h.trim, 3], ['#e8edf0', 1.6], [h.helmet, 2.4], [o.guest.look.jersey, 0.5]]; this.free();
      this.far = [0, 1, 2].map(f => crowdSheet(96, 15, 15, fans, 11, f, T.crowd));
      this.side = [0, 1, 2].map(f => crowdSheet(144, 15, 10, fans, 29, f, T.crowd));
      this.sky = skySheet(T, 5, o.city || (this.name === 'desert' ? 'flat' : ''));
      this.wall = this.board(1400, 34, h, o.words || ['SEATTLE', 'RAIN OR SHINE', 'GET LOUD', 'LET IT FLY']);
      this.shade = null;
    }
    /* phones are slow to take canvases back by themselves */
    free() { for (const c of [...(this.far || []), ...(this.side || []), this.sky && this.sky.c, this.wall, this.shade && this.shade.c]) if (c) c.width = c.height = 0; }

    board(w, h, look, words) {
      const c = make(w, h), x = c.getContext('2d');
      x.fillStyle = shade(look.helmet, -0.1); x.fillRect(0, 0, w, h);
      x.fillStyle = look.trim; x.fillRect(0, 0, w, 3);
      let px = 40, i = 0;
      while (px < w - 60) {
        const s = words[i++ % words.length], ww = QB.letters.measure(s, 17);
        QB.letters.draw(x, s, px, 10, 17, { fill: i % 2 ? '#ffffff' : look.trim }); px += ww + 70;
      }
      return c;
    }

    update(dt, hype) {
      this.t += dt; this.hype = QB.damp(this.hype, hype, 2, dt);
      if (this.T.lamps > 0.4 && Math.random() < dt * 5 * this.hype) this.flash.push([Math.random(), Math.random(), Math.random() < 0.6 ? 0 : Math.random() < 0.5 ? 1 : 2, 0.16]);
      for (const f of this.flash) f[3] -= dt;
      if (this.flash.length && this.flash[0][3] <= 0) this.flash.shift();
    }

    drawSky(ctx, cam) {
      const T = this.T, hz = cam.cy - Math.tan(cam.pitch) * cam.f + cam.oy;
      if (hz < -140) return;
      const S = this.sky, k = Math.max(cam.w / 620, 0.62) * cam.f / 560, off = -cam.yaw * cam.f * 0.9 - cam.x * 0.8;
      const w = S.W * k, h = S.H * k, x = cam.cx - w * 0.62 + off + cam.ox;
      ctx.fillStyle = T.sky[0]; ctx.fillRect(0, 0, cam.w, Math.max(0, hz - S.hz * k + 2));
      ctx.drawImage(S.c, x, hz - S.hz * k, w, h);
      if (x > 0) ctx.drawImage(S.c, x - w + 1, hz - S.hz * k, w, h);
      if (x + w < cam.w) ctx.drawImage(S.c, x + w - 1, hz - S.hz * k, w, h);
    }

    drawStands(ctx, cam) {
      const T = this.T, f = Math.floor(this.t * (2 + this.hype * 7)), i = [0, 1, 2, 1][f % 4], tier = shade(this.host.look.helmet, -0.35);
      /* concrete behind the seats */
      ctx.fillStyle = tier;
      ctx.beginPath(); facet(ctx, cam, [-62, 138, 0, 62, 138, 0, 62, 138, 19, -62, 138, 19]); ctx.fill();
      for (const s of [-1, 1]) { ctx.beginPath(); facet(ctx, cam, [s * SEAT1, -30, 0, s * SEAT1, 140, 0, s * SEAT1, 140, SEATZ + 2.4, s * SEAT1, -30, SEATZ + 2.4]); ctx.fill(); }
      const y0 = Math.max(-30, cam.y - 2), len = 146 - y0;
      if (len > 0) {
        /* take the matching part of the side pictures so the fans stay in their seats while the camera moves */
        for (const s of [-1, 1]) this.sideStand(ctx, cam, this.side[i], s);
      }
      rise(ctx, cam, this.far[i], -58, 58, [117.4, 1.5], [137.4, 17.5], 16);
      rise(ctx, cam, this.wall, -34, 34, [117.2, 0], [117.2, 1.7], 2);
      /* the rim and its lamps */
      if (T.lamps) for (const lx of [-46, -16, 16, 46]) this.lamp(ctx, cam, lx, 139, 27);
      for (const fl of this.flash) {
        let x, y, z;
        if (fl[2] === 0) { x = lerp(-50, 50, fl[0]); y = 118 + fl[1] * 18; z = 2 + fl[1] * 15; } else { const s = fl[2] === 1 ? -1 : 1; x = s * lerp(SEAT0, SEAT1, fl[1]); y = lerp(cam.y + 20, 115, fl[0]); z = 1.5 + fl[1] * 13; }
        if (cam.depth(x, y, z) < 3) continue;
        const p = cam.project(x, y, z), r = Math.max(2, p.s * 0.7);
        ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.moveTo(p.x - r, p.y); ctx.lineTo(p.x, p.y - r * 0.3); ctx.lineTo(p.x + r, p.y); ctx.lineTo(p.x, p.y + r * 0.3);
        ctx.moveTo(p.x, p.y - r); ctx.lineTo(p.x + r * 0.3, p.y); ctx.lineTo(p.x, p.y + r); ctx.lineTo(p.x - r * 0.3, p.y); ctx.fill();
      }
    }

    sideStand(ctx, cam, img, s) {
      const seg = 6, px = img.width / 146, h = img.height;
      const first = Math.floor((cam.y - 4) / seg) * seg;
      for (let y = Math.max(-30, first); y < 116; y += seg) {
        const x0 = s * SEAT0, x1 = s * SEAT1;
        if (cam.depth(x0, y, 1.5) < 2.5 || cam.depth(x1, y, SEATZ) < 2.5) continue;
        cam.project(x0, y, 1.5, pa); cam.project(x0, y + seg * 1.04, 1.5, pb); cam.project(x1, y, SEATZ, pc);
        if (Math.max(pa.x, pb.x, pc.x) < -40 || Math.min(pa.x, pb.x, pc.x) > cam.w + 40) continue;
        const sx = (y + 30) * px, sw = seg * px;
        ctx.save();
        ctx.transform((pb.x - pa.x) / sw, (pb.y - pa.y) / sw, (pa.x - pc.x) / h, (pa.y - pc.y) / h, pc.x, pc.y);
        ctx.drawImage(img, sx, 0, sw, h, 0, 0, sw, h);
        ctx.restore();
      }
      ctx.fillStyle = shade(this.host.look.helmet, -0.05); ctx.beginPath();
      facet(ctx, cam, [s * (SEAT0 - 0.2), Math.max(-30, cam.y - 2), 0, s * (SEAT0 - 0.2), 117.2, 0, s * (SEAT0 - 0.2), 117.2, 1.7, s * (SEAT0 - 0.2), Math.max(-30, cam.y - 2), 1.7]); ctx.fill();
      ctx.fillStyle = this.host.look.trim; ctx.beginPath();
      facet(ctx, cam, [s * (SEAT0 - 0.22), Math.max(-30, cam.y - 2), 1.5, s * (SEAT0 - 0.22), 117.2, 1.5, s * (SEAT0 - 0.22), 117.2, 1.72, s * (SEAT0 - 0.22), Math.max(-30, cam.y - 2), 1.72]); ctx.fill();
    }

    lamp(ctx, cam, x, y, z) {
      if (cam.depth(x, y, z) < 4) return;
      const a = cam.project(x, y, 14, pa), b = cam.project(x, y, z, pb);
      if (b.y > cam.h || b.y < -80) return;
      ctx.strokeStyle = '#16283d'; ctx.lineWidth = Math.max(1.5, b.s * 0.7); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      const w = b.s * 6.4, h = b.s * 3;
      const g = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, w * 1.7);
      g.addColorStop(0, `rgba(235,248,255,${0.4 * this.T.lamps})`); g.addColorStop(1, 'rgba(235,248,255,0)');
      ctx.fillStyle = g; ctx.fillRect(b.x - w * 1.7, b.y - w * 1.7, w * 3.4, w * 3.4);
      ctx.fillStyle = '#16283d'; ctx.fillRect(b.x - w / 2, b.y - h / 2, w, h);
      ctx.fillStyle = '#f6fdff';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) ctx.fillRect(b.x - w / 2 + w * (0.06 + i * 0.235), b.y - h / 2 + h * (0.12 + j * 0.44), w * 0.18, h * 0.32);
    }

    drawField(ctx, cam, o = {}) {
      const T = this.T, h = this.host.look, line = T.line;
      const bottom = cam.ground(cam.cx, cam.h + 30), yLow = Math.max(-22, Math.min(bottom.y, cam.y + 200) - 4);
      const from = cam.yaw === 0 ? yLow : -22;
      fillSlab(ctx, cam, -SEAT0, from, SEAT0, 117.3, T.apron);
      /* mown stripes */
      for (let y = -END; y < 100 + END; y += 5) {
        if (y + 5 < from) continue;
        fillSlab(ctx, cam, -HALF, Math.max(y, from), HALF, y + 5.05, T.turf[(Math.floor((y + END) / 5)) % 2]);
      }
      /* end zones */
      const zone = (y0, y1, col, word, wc) => {
        if (y1 < from) return;
        fillSlab(ctx, cam, -HALF, Math.max(from, y0), HALF, y1, col);
        ctx.fillStyle = wc; ctx.beginPath();
        const size = Math.min(6.2, 33 / QB.letters.measure(word, 1, 2)); turfText(ctx, cam, word, 0, (y0 + y1) / 2, size, [1, 0], [0, 1], 2); ctx.fill();
      };
      zone(100, 100 + END, h.endzone || h.helmet, o.farWord || this.host.zone2 || this.host.nick, h.zoneText || h.trim);
      if (from < 0) zone(-END, 0, h.endzone || h.helmet, this.host.zone1 || this.host.city, h.zoneText || '#ffffff');

      if (T.snow) {
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath();
        for (const d of this.drifts) this.blob(ctx, cam, d[0], d[1], d[2], d[3]);
        ctx.fill();
      }
      /* blades of grass give the ground something to slide past */
      ctx.strokeStyle = T.snow ? 'rgba(80,130,100,.5)' : alpha(shade(T.turf[1], -0.28), 0.55); ctx.lineWidth = 1.3; ctx.beginPath();
      for (const g of this.tufts) {
        if (g[1] < from || cam.depth(g[0], g[1]) < 2) continue;
        const p = cam.project(g[0], g[1]); if (p.s < 7 || p.x < 0 || p.x > cam.w || p.y > cam.h || p.y < 0) continue;
        ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.s * 0.05, p.y - p.s * g[2] * 0.6);
      }
      ctx.stroke();
      if (T.wet) {
        ctx.fillStyle = `rgba(214,236,244,${0.1 * T.wet})`; ctx.beginPath();
        for (const d of this.pools) this.blob(ctx, cam, d[0], d[1], d[2], d[3]);
        ctx.fill();
      }

      this.drawBadge(ctx, cam);

      /* yard lines */
      ctx.fillStyle = alpha(line, 0.86); ctx.beginPath();
      for (let y = 5; y < 100; y += 5) if (y > from) slab(ctx, cam, -HALF, y - 0.1, HALF, y + 0.1);
      ctx.fill();
      ctx.beginPath();
      for (let y = 1; y < 100; y++) {
        if (y % 5 === 0 || y < from) continue;
        const p = cam.project(0, y); if (p.s < 6.5 || p.y > cam.h + 20 || p.y < -20) continue;
        for (const x of [-HALF + 0.3, -3.6, 2.9, HALF - 1]) slab(ctx, cam, x, y - 0.08, x + 0.7, y + 0.08);
      }
      ctx.fill();
      ctx.fillStyle = alpha(line, 0.95); ctx.beginPath();
      for (const y of [0, 100]) if (y > from) slab(ctx, cam, -HALF, y - 0.22, HALF, y + 0.22);
      slab(ctx, cam, -HALF - 1.3, Math.max(from, -END - 1.3), -HALF, 111.3); slab(ctx, cam, HALF, Math.max(from, -END - 1.3), HALF + 1.3, 111.3);
      slab(ctx, cam, -HALF - 1.3, 110, HALF + 1.3, 111.3); if (from < -END) slab(ctx, cam, -HALF - 1.3, -END - 1.3, HALF + 1.3, -END);
      ctx.fill();
      /* numbers read from the nearer sideline, one digit each side of the line */
      ctx.fillStyle = alpha(line, 0.88); ctx.beginPath();
      for (let y = 10; y < 100; y += 10) {
        const p = cam.project(0, y); if (y < from - 4 || p.y < -30 || p.y > cam.h + 60 || p.s < 3.2) continue;
        const v = String(y > 50 ? 100 - y : y);
        for (const s of [-1, 1]) {
          const x = s * 14.6, top = [-s, 0], dir = [0, s];
          turfText(ctx, cam, v[0], x, y - s * 1.35, 2.7, dir, top); turfText(ctx, cam, v[1], x, y + s * 1.35, 2.7, dir, top);
        }
      }
      ctx.fill();

      /* tonight's lines: where the ball is, and where the chains are */
      if (o.los !== undefined && o.los !== null) fillSlab(ctx, cam, -HALF, o.los - 0.16, HALF, o.los + 0.16, 'rgba(96,176,255,.9)');
      if (o.first !== undefined && o.first !== null && o.first < 100) fillSlab(ctx, cam, -HALF, o.first - 0.18, HALF, o.first + 0.18, 'rgba(255,214,51,.95)');
    }

    drawBadge(ctx, cam) {
      const p = cam.project(0, 50); if (p.y < -40 || p.y > cam.h + 160 || cam.depth(0, 50) < 3) return;
      if (this.badge && cam.yaw === 0) {
        const n = 22, img = this.badge, size = 11;
        ctx.globalAlpha = 0.8;
        for (let i = 0; i < n; i++) {
          const y1 = 50 + size / 2 - size * i / n, y0 = 50 + size / 2 - size * (i + 1) / n;
          if (cam.depth(0, y0) < 3) continue;
          const a = cam.project(-size / 2, y1, 0, pa), b = cam.project(size / 2, y1, 0, pb), c = cam.project(0, y0, 0, pc);
          ctx.drawImage(img, 0, img.height * i / n, img.width, img.height / n, a.x, a.y, b.x - a.x, c.y - a.y + 0.7);
        }
        ctx.globalAlpha = 1; return;
      }
      const h = this.host.look, oct = r => { const q = []; for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; q.push(Math.cos(a) * r, 50 + Math.sin(a) * r, 0); } return q; };
      const worn = c => mix(c, this.T.turf[0], 0.42); /* rubbed into the grass, so players stand out on top of it */
      ctx.fillStyle = worn(h.trim); ctx.beginPath(); facet(ctx, cam, oct(5.9)); ctx.fill();
      ctx.fillStyle = worn(h.helmet); ctx.beginPath(); facet(ctx, cam, oct(5.3)); ctx.fill();
      for (const [ink, pts] of QB.MARKS[h.mark || 'drop']) {
        ctx.fillStyle = worn(ink ? h.helmet : (h.markColor || h.trim)); ctx.beginPath();
        const q = []; for (const [a, b] of pts) q.push(a * 7.4, 50 + b * 7.4, 0);
        facet(ctx, cam, q); ctx.fill();
      }
    }

    blob(ctx, cam, x, y, rx, ry) {
      if (cam.depth(x, y) < 3) return;
      const p = cam.project(x, y); if (p.x < -80 || p.x > cam.w + 80 || p.y < -20 || p.y > cam.h + 40) return;
      ctx.moveTo(p.x + rx * p.s, p.y); ctx.ellipse(p.x, p.y, rx * p.s, ry * p.s * cam.sp, 0, 0, TAU);
    }

    /* The far posts. Drawn after everyone standing in front of the end line has been sorted behind them. */
    drawPosts(ctx, cam, y = 111, col = '#ffd633') {
      if (cam.depth(0, y, 6) < 3) return;
      const w = 3.1, bar = 3.4, top = 13;
      const go = (a, b) => { ctx.beginPath(); let p = cam.project(a[0], a[1], a[2]); ctx.moveTo(p.x, p.y); p = cam.project(b[0], b[1], b[2]); ctx.lineTo(p.x, p.y); ctx.stroke(); };
      const s = cam.project(0, y, bar).s;
      ctx.lineCap = 'round';
      for (const [c, k] of [['#071325', 0.5], [col, 0.3]]) {
        ctx.strokeStyle = c; ctx.lineWidth = Math.max(c === col ? 1.6 : 3, s * k);
        go([0, y + 0.6, 0], [0, y + 0.6, bar]); go([-w, y, bar], [w, y, bar]); go([-w, y, bar], [-w, y, top]); go([w, y, bar], [w, y, top]);
      }
      ctx.fillStyle = '#ff6b4a';
      for (const x of [-w, w]) { const p = cam.project(x, y, top); ctx.fillRect(p.x, p.y - p.s * 0.2, p.s * 0.9 * (0.7 + 0.3 * Math.sin(this.t * 6 + x)), p.s * 0.34); }
    }

    drawPylons(ctx, cam) {
      for (const y of [0, 100, 110]) for (const x of [-HALF - 0.3, HALF + 0.3]) {
        if (cam.depth(x, y) < 3) continue;
        const p = cam.project(x, y); if (p.y < -10 || p.y > cam.h + 10 || p.s < 4) continue;
        const w = p.s * 0.5, h = p.s * 1.1;
        ctx.fillStyle = '#071325'; ctx.fillRect(p.x - w / 2 - 1, p.y - h - 1, w + 2, h + 2); ctx.fillStyle = '#ff7a2e'; ctx.fillRect(p.x - w / 2, p.y - h, w, h);
        ctx.fillStyle = '#ffb27a'; ctx.fillRect(p.x - w / 2, p.y - h, w * 0.35, h);
      }
    }

    drawChains(ctx, cam, los, first) {
      const x = HALF + 2.4;
      const stick = (y, col, label) => {
        if (cam.depth(x, y) < 3) return;
        const a = cam.project(x, y, 0, pa), b = cam.project(x, y, 3.4, pb); if (a.x > cam.w + 30 || a.y > cam.h + 40 || a.y < -10) return;
        ctx.strokeStyle = '#071325'; ctx.lineWidth = Math.max(2.4, a.s * 0.26); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.2, a.s * 0.14); ctx.stroke();
        const r = Math.max(3, a.s * 0.55); ctx.fillStyle = '#071325'; ctx.beginPath(); ctx.arc(b.x, b.y, r + 1.2, 0, TAU); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, TAU); ctx.fill();
        if (label && r > 5) { ctx.save(); ctx.translate(b.x, b.y); ctx.scale(r / 12, r / 12); ctx.fillStyle = '#fff'; ctx.fill(QB.letters.path(label)); ctx.restore(); }
      };
      stick(los, '#ff7a2e'); if (first < 100) stick(first, '#ff7a2e');
    }

    /* Colour of the hour over the finished picture, darker toward the corners. */
    drawLight(ctx, cam) {
      const T = this.T;
      if (!this.shade || this.shade.w !== cam.w || this.shade.h !== cam.h) {
        const c = make(Math.ceil(cam.w / 4), Math.ceil(cam.h / 4)), x = c.getContext('2d');
        const wide = Math.max(1, c.width / c.height), mid = c.width / 2 / wide; x.scale(wide, 1); /* stretch the glow with the screen */
        const g = x.createRadialGradient(mid, c.height * 0.56, c.height * 0.2, mid, c.height * 0.52, c.height * 0.72);
        g.addColorStop(0, alpha(T.dim, T.dimA * 0.5)); g.addColorStop(1, alpha(mix(T.dim, '#04101f', 0.6), 0.42));
        x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
        if (T.fog) { const f = x.createLinearGradient(0, 0, 0, c.height * 0.62); f.addColorStop(0, 'rgba(214,224,222,.95)'); f.addColorStop(0.45, 'rgba(214,224,222,.62)'); f.addColorStop(1, 'rgba(214,224,222,0)'); x.fillStyle = f; x.fillRect(0, 0, c.width, c.height); }
        this.shade = { c, w: cam.w, h: cam.h };
      }
      ctx.drawImage(this.shade.c, 0, 0, cam.w, cam.h);
    }
  }

  QB.THEMES = THEMES;
  QB.Stadium = Stadium;
  QB.paint = { facet, slab, turfText, make };
}
