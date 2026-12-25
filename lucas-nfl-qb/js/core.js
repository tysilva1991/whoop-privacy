/* Lucas NFL QB: shared helpers. Every other file hangs its parts off QB. */
const QB = {};

{
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const unlerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeIn = t => Math.pow(clamp(t, 0, 1), 3);
  const easeBack = t => { t = clamp(t, 0, 1) - 1; return t * t * (2.7 * t + 1.7) + 1; };
  const hyp = (x, y) => Math.sqrt(x * x + y * y);
  const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);
  /* Frame-rate independent follow: k is roughly "how much per second". */
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  const wrapAngle = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const dampAngle = (a, b, k, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-k * dt));

  class Rng {
    constructor(seed) { this.s = (seed === undefined ? (Math.random() * 4294967296) : seed) >>> 0; }
    next() {
      this.s = (this.s + 0x6d2b79f5) >>> 0;
      let t = this.s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    range(a, b) { return a + (b - a) * this.next(); }
    int(a, b) { return Math.floor(this.range(a, b + 1)); }
    chance(p) { return this.next() < p; }
    pick(list) { return list[Math.floor(this.next() * list.length)]; }
    sign() { return this.next() < 0.5 ? -1 : 1; }
    gauss() {
      let u = 0;
      while (u === 0) u = this.next();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * this.next());
    }
    weighted(pairs) {
      let total = 0;
      for (const p of pairs) total += p[1];
      let r = this.next() * total;
      for (const p of pairs) { r -= p[1]; if (r <= 0) return p[0]; }
      return pairs[pairs.length - 1][0];
    }
    shuffle(list) {
      const a = list.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = this.int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    }
  }

  /* Colour helpers work on #rrggbb and cache their answers, since drawing asks for the same few shades all the time. */
  const cache = new Map();
  const parse = hex => { if (hex.length === 4) hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3]; return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; };
  const toHex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => {
    const key = a + b + t.toFixed(2);
    let v = cache.get(key);
    if (!v) {
      const A = parse(a), B = parse(b);
      v = toHex([lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]);
      if (cache.size > 4000) cache.clear();
      cache.set(key, v);
    }
    return v;
  };
  const shade = (hex, t) => (t < 0 ? mix(hex, '#04101f', -t) : mix(hex, '#ffffff', t));
  const alpha = (hex, a) => { const c = parse(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  const luma = hex => { const c = parse(hex); return (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255; };

  Object.assign(QB, {
    TAU, clamp, lerp, unlerp, smooth, easeOut, easeIn, easeBack, hyp, dist, damp, wrapAngle, dampAngle,
    Rng, mix, shade, alpha, luma,
    FIELD: { half: 21, end: 10 }             /* yards from the middle to a sideline, and the depth of an end zone */
  });
}
