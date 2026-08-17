/* ============================================================
 * 数学工具库:常量、标量函数、二维向量
 * ============================================================ */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const HALF_PI = Math.PI / 2;

  const M = {
    TAU: TAU,
    HALF_PI: HALF_PI,
    DEG2RAD: Math.PI / 180,
    RAD2DEG: 180 / Math.PI,

    /** 线性插值 */
    lerp(a, b, t) { return a + (b - a) * t; },

    /** 夹取到 [min, max] */
    clamp(v, min, max) { return v < min ? min : (v > max ? max : v); },

    /** 夹取到 [0, 1] */
    clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); },

    /** 把 v 从 [a,b] 线性映射到 [c,d](不夹取) */
    map(v, a, b, c, d) { return c + ((v - a) / (b - a)) * (d - c); },

    /** 把 v 从 [a,b] 映射到 [c,d] 并夹取 */
    mapClamp(v, a, b, c, d) {
      const t = M.clamp01((v - a) / (b - a));
      return c + t * (d - c);
    },

    /** 经典 smoothstep,输入自动归一化到 [0,1] */
    smoothstep(edge0, edge1, x) {
      const t = M.clamp01((x - edge0) / (edge1 - edge0));
      return t * t * (3 - 2 * t);
    },

    /** 更平滑的 smootherstep(Perlin 改良版) */
    smootherstep(edge0, edge1, x) {
      const t = M.clamp01((x - edge0) / (edge1 - edge0));
      return t * t * t * (t * (t * 6 - 15) + 10);
    },

    /** 两点距离 */
    dist(x1, y1, x2, y2) {
      const dx = x2 - x1, dy = y2 - y1;
      return Math.sqrt(dx * dx + dy * dy);
    },

    /** 两点距离平方(避免开方的快速比较) */
    distSq(x1, y1, x2, y2) {
      const dx = x2 - x1, dy = y2 - y1;
      return dx * dx + dy * dy;
    },

    /** 小数部分 */
    fract(v) { return v - Math.floor(v); },

    /** 把 v 卷绕到 [min, max) 区间 */
    wrap(v, min, max) {
      const range = max - min;
      let r = (v - min) % range;
      if (r < 0) r += range;
      return r + min;
    },

    /** 三角波往返:t 在 [0, len*2) 内先升后降 */
    pingpong(t, len) {
      const r = M.wrap(t, 0, len * 2);
      return r < len ? r : len * 2 - r;
    },

    /**
     * 帧率无关的指数阻尼插值。
     * lambda 越大收敛越快,dt 为帧间隔秒数。
     */
    damp(a, b, lambda, dt) {
      return M.lerp(a, b, 1 - Math.exp(-lambda * dt));
    },

    /** 有符号角度差,结果在 (-PI, PI] */
    angleDiff(a, b) {
      let d = M.wrap(b - a, -Math.PI, Math.PI);
      if (d === -Math.PI) d = Math.PI;
      return d;
    },

    /** 点是否落在矩形内 */
    isPointInRect(px, py, x, y, w, h) {
      return px >= x && px <= x + w && py >= y && py <= y + h;
    },
  };

  /* ------------------------------------------------------------
   * 二维向量。所有 setter 方法返回 this 以便链式调用。
   * ------------------------------------------------------------ */
  class Vec2 {
    constructor(x, y) {
      this.x = x || 0;
      this.y = y || 0;
    }

    set(x, y) { this.x = x; this.y = y; return this; }
    copy(v) { this.x = v.x; this.y = v.y; return this; }
    clone() { return new Vec2(this.x, this.y); }

    add(v) { this.x += v.x; this.y += v.y; return this; }
    addXY(x, y) { this.x += x; this.y += y; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; return this; }
    mul(s) { this.x *= s; this.y *= s; return this; }
    div(s) { this.x /= s; this.y /= s; return this; }

    length() { return Math.sqrt(this.x * this.x + this.y * this.y); }
    lengthSq() { return this.x * this.x + this.y * this.y; }

    normalize() {
      const len = this.length();
      if (len > 1e-9) { this.x /= len; this.y /= len; }
      return this;
    }

    setLength(len) { return this.normalize().mul(len); }

    /** 限制最大长度 */
    limit(max) {
      const lsq = this.lengthSq();
      if (lsq > max * max) {
        const len = Math.sqrt(lsq);
        this.x = (this.x / len) * max;
        this.y = (this.y / len) * max;
      }
      return this;
    }

    dist(v) { return M.dist(this.x, this.y, v.x, v.y); }
    distSq(v) { return M.distSq(this.x, this.y, v.x, v.y); }
    dot(v) { return this.x * v.x + this.y * v.y; }
    cross(v) { return this.x * v.y - this.y * v.x; }
    angle() { return Math.atan2(this.y, this.x); }

    rotate(theta) {
      const c = Math.cos(theta), s = Math.sin(theta);
      const nx = this.x * c - this.y * s;
      const ny = this.x * s + this.y * c;
      this.x = nx; this.y = ny;
      return this;
    }

    lerp(v, t) {
      this.x += (v.x - this.x) * t;
      this.y += (v.y - this.y) * t;
      return this;
    }

    /** 顺时针垂直向量 */
    perp() { return new Vec2(-this.y, this.x); }

    static fromAngle(theta, len) {
      const l = len === undefined ? 1 : len;
      return new Vec2(Math.cos(theta) * l, Math.sin(theta) * l);
    }
    static add(a, b) { return new Vec2(a.x + b.x, a.y + b.y); }
    static sub(a, b) { return new Vec2(a.x - b.x, a.y - b.y); }
  }

  PU.Math = M;
  PU.Vec2 = Vec2;
})();
