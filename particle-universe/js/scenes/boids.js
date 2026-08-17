/* ============================================================
 * 场景:暮色鸟群 Dusk Flock
 * 经典 Boids 群体智能:分离 / 对齐 / 聚合三规则,
 * 空间网格加速邻居查询。移动指针引导鸟群,按住驱散。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;
  const TAU = M.TAU;

  const PERCEPTION = 56;       // 对齐/聚合感知半径
  const SEPARATION = 26;       // 分离半径
  const MAX_SPEED = 165;
  const MIN_SPEED = 70;
  const MAX_FORCE = 340;
  const EDGE_MARGIN = 90;
  const CELL = 56;             // 空间网格大小 = 感知半径

  class BoidsScene extends PU.Scene {
    constructor() {
      super({
        id: 'boids',
        name: '暮色鸟群',
        nameEn: 'Dusk Flock',
        icon: '鸟',
        hint: '移动指针引导鸟群,按住把它们驱散',
      });
    }

    init(engine) {
      super.init(engine);
      this.boids = [];
      const n = this.budget(170);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const speed = R.range(MIN_SPEED, MAX_SPEED);
        this.boids.push({
          x: R.range(0, this.w),
          y: R.range(this.h * 0.15, this.h * 0.7),
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          flapPhase: R.range(0, TAU),
          flapSpeed: R.range(9, 14),
          shade: R.range(0, 1),
        });
      }
      this.grid = new Map();
      this.hills = null;
      this.sunSprite = PU.Color.makeGlowSprite(150, [
        [0, 'rgba(255,214,140,0.95)'],
        [0.2, 'rgba(255,190,110,0.75)'],
        [0.45, 'rgba(255,150,90,0.22)'],
        [1, 'rgba(255,130,80,0)'],
      ]);
    }

    dispose() {
      this.boids = null;
      this.grid = null;
      this.hills = null;
      this.sunSprite = null;
    }

    onResize(w, h) {
      this._buildHills(w, h);
    }

    _buildHills(w, h) {
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, w);
      cv.height = Math.max(1, h);
      const g = cv.getContext('2d');
      const layers = [
        { base: 0.8, amp: 0.09, color: '#2b1a33', seed: 4.4 },
        { base: 0.88, amp: 0.07, color: '#190f22', seed: 9.2 },
        { base: 0.95, amp: 0.05, color: '#0c0714', seed: 15.8 },
      ];
      for (let i = 0; i < layers.length; i++) {
        const L = layers[i];
        const noise = new PU.SimplexNoise(R.seeded(L.seed * 991));
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= w; x += 5) {
          const y = h * L.base - Math.abs(PU.fbm2(noise, x * 0.0018, L.seed, 3)) * h * L.amp * 2;
          g.lineTo(x, y);
        }
        g.lineTo(w, h);
        g.closePath();
        g.fillStyle = L.color;
        g.fill();
      }
      this.hills = cv;
    }

    /* ---------------------------------------------------------- */
    _gridKey(cx, cy) { return cx + cy * 4096; }

    _rebuildGrid() {
      this.grid.clear();
      for (let i = 0; i < this.boids.length; i++) {
        const b = this.boids[i];
        const key = this._gridKey((b.x / CELL) | 0, (b.y / CELL) | 0);
        let bucket = this.grid.get(key);
        if (!bucket) {
          bucket = [];
          this.grid.set(key, bucket);
        }
        bucket.push(b);
      }
    }

    update(dt, t) {
      this._rebuildGrid();
      const pt = this.pointer;
      const scatter = pt.down;
      const w = this.w, h = this.h;

      for (let i = 0; i < this.boids.length; i++) {
        const b = this.boids[i];
        let alignX = 0, alignY = 0;
        let cohX = 0, cohY = 0;
        let sepX = 0, sepY = 0;
        let neighbors = 0, tooClose = 0;

        // 空间网格内查询 3x3 邻域
        const gx = (b.x / CELL) | 0;
        const gy = (b.y / CELL) | 0;
        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const bucket = this.grid.get(this._gridKey(gx + ox, gy + oy));
            if (!bucket) continue;
            for (let k = 0; k < bucket.length; k++) {
              const other = bucket[k];
              if (other === b) continue;
              const dx = other.x - b.x;
              const dy = other.y - b.y;
              const d2 = dx * dx + dy * dy;
              if (d2 > PERCEPTION * PERCEPTION) continue;
              alignX += other.vx; alignY += other.vy;
              cohX += other.x; cohY += other.y;
              neighbors++;
              if (d2 < SEPARATION * SEPARATION && d2 > 0.01) {
                const inv = 1 / d2;
                sepX -= dx * inv;
                sepY -= dy * inv;
                tooClose++;
              }
            }
          }
        }

        let ax = 0, ay = 0;

        if (neighbors > 0) {
          // 对齐:趋向邻居平均速度
          const ali = this._steer(b, alignX / neighbors, alignY / neighbors);
          ax += ali.x * 1.0; ay += ali.y * 1.0;
          // 聚合:趋向邻居质心
          const coh = this._steerTo(b, cohX / neighbors, cohY / neighbors, MAX_SPEED);
          ax += coh.x * 0.72; ay += coh.y * 0.72;
        }
        if (tooClose > 0) {
          const sep = this._steer(b, sepX * MAX_SPEED, sepY * MAX_SPEED);
          ax += sep.x * 1.55; ay += sep.y * 1.55;
        }

        // 指针交互:按住四散,否则温和跟随
        if (pt.inside) {
          const dx = pt.x - b.x, dy = pt.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (scatter && d2 < 220 * 220) {
            const d = Math.sqrt(d2) + 1e-4;
            const panic = M.mapClamp(d, 0, 220, 3.2, 0.6);
            ax -= (dx / d) * MAX_FORCE * panic;
            ay -= (dy / d) * MAX_FORCE * panic;
          } else if (!scatter && d2 > 120 * 120) {
            const fol = this._steerTo(b, pt.x, pt.y, MAX_SPEED);
            ax += fol.x * 0.34; ay += fol.y * 0.34;
          }
        }

        // 边界回避
        if (b.x < EDGE_MARGIN) ax += M.map(b.x, 0, EDGE_MARGIN, MAX_FORCE * 2, 0);
        if (b.x > w - EDGE_MARGIN) ax -= M.map(b.x, w - EDGE_MARGIN, w, 0, MAX_FORCE * 2);
        if (b.y < EDGE_MARGIN) ay += M.map(b.y, 0, EDGE_MARGIN, MAX_FORCE * 2, 0);
        if (b.y > h - EDGE_MARGIN) ay -= M.map(b.y, h - EDGE_MARGIN, h, 0, MAX_FORCE * 2);

        // 限制转向力,积分
        const fMag = Math.sqrt(ax * ax + ay * ay);
        if (fMag > MAX_FORCE * 3) {
          const s = (MAX_FORCE * 3) / fMag;
          ax *= s; ay *= s;
        }
        b.vx += ax * dt;
        b.vy += ay * dt;

        const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (speed > MAX_SPEED) {
          b.vx = (b.vx / speed) * MAX_SPEED;
          b.vy = (b.vy / speed) * MAX_SPEED;
        } else if (speed < MIN_SPEED && speed > 1e-4) {
          b.vx = (b.vx / speed) * MIN_SPEED;
          b.vy = (b.vy / speed) * MIN_SPEED;
        }

        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.x = M.clamp(b.x, -10, w + 10);
        b.y = M.clamp(b.y, -10, h + 10);
      }
    }

    /** 期望速度 → 受限转向力 */
    _steer(b, desiredX, desiredY) {
      const mag = Math.sqrt(desiredX * desiredX + desiredY * desiredY);
      if (mag < 1e-6) return { x: 0, y: 0 };
      const dx = (desiredX / mag) * MAX_SPEED - b.vx;
      const dy = (desiredY / mag) * MAX_SPEED - b.vy;
      const fm = Math.sqrt(dx * dx + dy * dy);
      if (fm > MAX_FORCE) {
        return { x: (dx / fm) * MAX_FORCE, y: (dy / fm) * MAX_FORCE };
      }
      return { x: dx, y: dy };
    }

    /** 朝目标点的受限转向力 */
    _steerTo(b, tx, ty, speed) {
      return this._steer(b, tx - b.x, ty - b.y, speed);
    }

    /* ---------------------------------------------------------- */
    render(ctx) {
      const w = this.w, h = this.h;
      const t = this.time;

      // 暮色天空
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#1b1033');
      sky.addColorStop(0.45, '#4a2150');
      sky.addColorStop(0.72, '#a34a57');
      sky.addColorStop(0.92, '#e08a55');
      sky.addColorStop(1, '#f2b46a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // 落日
      const sunR = Math.min(w, h) * 0.3;
      const sunX = w * 0.5, sunY = h * 0.78;
      ctx.drawImage(this.sunSprite, sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);

      // 鸟群(剪影三角形 + 翅膀扇动)
      for (let i = 0; i < this.boids.length; i++) {
        const b = this.boids[i];
        const angle = Math.atan2(b.vy, b.vx);
        const flap = Math.sin(t * b.flapSpeed + b.flapPhase);
        const wingSpread = 3.4 + flap * 2.2;
        const shade = 12 + b.shade * 14;

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(angle);
        ctx.fillStyle = 'hsl(268,32%,' + shade + '%)';
        ctx.beginPath();
        ctx.moveTo(5.5, 0);
        ctx.lineTo(-4.5, -wingSpread);
        ctx.lineTo(-2.2, 0);
        ctx.lineTo(-4.5, wingSpread);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (this.hills) ctx.drawImage(this.hills, 0, 0);
    }

    particleCount() {
      return this.boids ? this.boids.length : 0;
    }
  }

  PU.registerScene(new BoidsScene());
})();
