/* The camera looks down the field from behind the offence.
   World units are yards: x runs across the field, y downfield, z up. */
{
  class Camera {
    constructor() {
      this.x = 0; this.y = 0; this.z = 38;
      this.pitch = 0.85; this.yaw = 0; this.f = 560;
      this.w = 390; this.h = 844; this.cx = 195; this.cy = 422;
      this.shake = 0; this.ox = 0; this.oy = 0;
      this.ready();
    }

    size(w, h) { this.w = w; this.h = h; this.cx = w / 2; this.cy = h / 2; }

    ready() {
      this.cp = Math.cos(this.pitch); this.sp = Math.sin(this.pitch);
      this.cyaw = Math.cos(this.yaw); this.syaw = Math.sin(this.yaw);
      return this;
    }

    /* Put the camera so that ground point (tx, ty) shows at height `at` (0 top, 1 bottom) with `scale` pixels per yard. */
    frame(tx, ty, scale, pitch, at = 0.7, yaw = 0, f = this.f, tz = 0) {
      this.pitch = pitch; this.yaw = yaw; this.f = f;
      this.ready();
      const d = f / scale;
      const up = (this.cy - at * this.h) * d / f;
      const ry = d * this.cp + up * this.sp, dz = -d * this.sp + up * this.cp;
      this.x = tx - ry * this.syaw;
      this.y = ty - ry * this.cyaw;
      this.z = tz - dz;
    }

    depth(x, y, z = 0) {
      const dx = x - this.x, dy = y - this.y;
      return (dx * this.syaw + dy * this.cyaw) * this.cp - (z - this.z) * this.sp;
    }

    /* Returns the shared result object: copy what you need before the next call. */
    project(x, y, z = 0, out = Camera.out) {
      const dx = x - this.x, dy = y - this.y, dz = z - this.z;
      const rx = dx * this.cyaw - dy * this.syaw, ry = dx * this.syaw + dy * this.cyaw;
      let d = ry * this.cp - dz * this.sp;
      if (d < 0.5) d = 0.5;
      const s = this.f / d;
      out.x = this.cx + rx * s + this.ox;
      out.y = this.cy - (ry * this.sp + dz * this.cp) * s + this.oy;
      out.s = s; out.d = d;
      return out;
    }

    /* Screen point to the turf. Points at or above the horizon land far away. */
    ground(sx, sy) {
      const u = (sx - this.cx - this.ox) / this.f, v = (this.cy + this.oy - sy) / this.f;
      const fy = this.cp + v * this.sp, fz = -this.sp + v * this.cp;
      const k = fz < -0.02 ? -this.z / fz : 400;
      const rx = u * k, ry = fy * k;
      return { x: this.x + rx * this.cyaw + ry * this.syaw, y: this.y - rx * this.syaw + ry * this.cyaw };
    }
  }
  Camera.out = { x: 0, y: 0, s: 1, d: 1 };
  QB.Camera = Camera;
}
