/* ============================================================
 * 场景:静谧雪夜 Silent Snowfall
 * 三层视差雪花随噪声风场飘落,雪原上松林静立。
 * 指针划过可拨动附近的雪花。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;
  const TAU = M.TAU;

  // 视差层:far 小而慢,near 大而快
  const FLAKE_LAYERS = [
    { count: 150, rMin: 0.7, rMax: 1.4, vyMin: 16, vyMax: 30, alpha: 0.4, windScale: 0.4 },
    { count: 110, rMin: 1.4, rMax: 2.4, vyMin: 34, vyMax: 62, alpha: 0.65, windScale: 0.7 },
    { count: 70, rMin: 2.4, rMax: 4.2, vyMin: 66, vyMax: 108, alpha: 0.92, windScale: 1 },
  ];

  class SnowScene extends PU.Scene {
    constructor() {
      super({
        id: 'snow',
        name: '静谧雪夜',
        nameEn: 'Silent Snowfall',
        icon: '雪',
        hint: '移动指针,拨动身边的雪花',
      });
    }

    init(engine) {
      super.init(engine);
      this.flakes = [];
      this.scenery = null;
      this.sparkles = [];
      this.prevPointerX = 0;
      this.moonSprite = PU.Color.makeGlowSprite(120, [
        [0, 'rgba(250,252,255,1)'],
        [0.2, 'rgba(245,250,255,0.95)'],
        [0.28, 'rgba(225,235,250,0.3)'],
        [1, 'rgba(210,225,245,0)'],
      ]);
      this._buildFlakes();
      this._buildSparkles();
    }

    dispose() {
      this.flakes = null;
      this.scenery = null;
      this.sparkles = null;
      this.moonSprite = null;
    }

    onResize(w, h) {
      this._buildFlakes();
      this._buildSparkles();
      this._buildScenery(w, h);
    }

    _buildFlakes() {
      this.flakes.length = 0;
      const q = M.clamp(Math.sqrt((this.w * this.h) / (1280 * 720)), 0.6, 1.5);
      for (let li = 0; li < FLAKE_LAYERS.length; li++) {
        const L = FLAKE_LAYERS[li];
        const n = Math.round(L.count * q);
        for (let i = 0; i < n; i++) {
          this.flakes.push({
            layer: li,
            x: R.range(0, this.w),
            y: R.range(0, this.h),
            r: R.range(L.rMin, L.rMax),
            vy: R.range(L.vyMin, L.vyMax),
            swayPhase: R.range(0, TAU),
            swaySpeed: R.range(0.5, 1.6),
            swayAmp: R.range(8, 26),
            alpha: L.alpha * R.range(0.75, 1),
            pushX: 0, // 指针拨动产生的额外速度
          });
        }
      }
    }

    /** 雪地上零星的闪光点 */
    _buildSparkles() {
      this.sparkles.length = 0;
      for (let i = 0; i < 40; i++) {
        this.sparkles.push({
          x: R.range(0, this.w),
          y: R.range(this.h * 0.86, this.h * 0.98),
          phase: R.range(0, TAU),
          speed: R.range(1.5, 4),
        });
      }
    }

    /** 远山、松林与雪原(静态,预渲染) */
    _buildScenery(w, h) {
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, w);
      cv.height = Math.max(1, h);
      const g = cv.getContext('2d');
      const rand = R.seeded(886644);

      // 两层远山
      const ridges = [
        { base: 0.68, amp: 0.12, color: '#101a2e', seed: 3.7 },
        { base: 0.78, amp: 0.09, color: '#0a1220', seed: 8.9 },
      ];
      for (let i = 0; i < ridges.length; i++) {
        const rd = ridges[i];
        const noise = new PU.SimplexNoise(R.seeded(rd.seed * 733));
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= w; x += 5) {
          const y = h * rd.base - Math.abs(PU.fbm2(noise, x * 0.002, rd.seed, 3)) * h * rd.amp * 2;
          g.lineTo(x, y);
        }
        g.lineTo(w, h);
        g.closePath();
        g.fillStyle = rd.color;
        g.fill();
      }

      // 雪原
      const snowGrad = g.createLinearGradient(0, h * 0.82, 0, h);
      snowGrad.addColorStop(0, '#2a3b55');
      snowGrad.addColorStop(0.35, '#1d2b42');
      snowGrad.addColorStop(1, '#141e30');
      g.fillStyle = snowGrad;
      g.beginPath();
      g.moveTo(0, h * 0.86);
      g.quadraticCurveTo(w * 0.4, h * 0.82, w, h * 0.87);
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.closePath();
      g.fill();

      // 松林剪影(三角形层叠)
      let x = -20;
      while (x < w + 20) {
        const treeH = h * (0.06 + rand() * 0.08);
        const baseY = h * (0.86 + rand() * 0.04);
        const half = treeH * 0.34;
        g.fillStyle = rand() < 0.5 ? '#0a1524' : '#0d1a2c';
        // 三层树冠
        for (let tier = 0; tier < 3; tier++) {
          const ty = baseY - treeH * (0.32 + tier * 0.26);
          const tw = half * (1 - tier * 0.24);
          g.beginPath();
          g.moveTo(x, ty);
          g.lineTo(x - tw, ty + treeH * 0.34);
          g.lineTo(x + tw, ty + treeH * 0.34);
          g.closePath();
          g.fill();
        }
        g.fillRect(x - 1.5, baseY - treeH * 0.12, 3, treeH * 0.12);
        x += 26 + rand() * 70;
      }
      this.scenery = cv;
    }

    /* ---------------------------------------------------------- */
    update(dt, t) {
      const pt = this.pointer;
      const pointerVX = (pt.x - this.prevPointerX) / Math.max(dt, 1e-4);
      this.prevPointerX = pt.x;

      const globalWind = PU.noise.noise2D(t * 0.08, 3.3) * 34;

      for (let i = 0; i < this.flakes.length; i++) {
        const f = this.flakes[i];
        const L = FLAKE_LAYERS[f.layer];

        // 指针拨动:近距离雪花被推走
        if (pt.inside && f.layer >= 1) {
          const dx = f.x - pt.x, dy = f.y - pt.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 90 * 90) {
            const d = Math.sqrt(d2) + 1e-4;
            const power = (1 - d / 90) * 0.06;
            f.pushX += (dx / d) * Math.abs(pointerVX) * power;
          }
        }
        f.pushX *= Math.exp(-2.4 * dt);

        const sway = Math.sin(t * f.swaySpeed + f.swayPhase) * f.swayAmp;
        f.x += (globalWind * L.windScale + sway * 0.4 + f.pushX) * dt * 3;
        f.y += f.vy * dt;

        if (f.y > this.h + 6) {
          f.y = -6;
          f.x = R.range(0, this.w);
          f.pushX = 0;
        }
        if (f.x > this.w + 8) f.x = -8;
        else if (f.x < -8) f.x = this.w + 8;
      }
    }

    /* ---------------------------------------------------------- */
    render(ctx) {
      const w = this.w, h = this.h;
      const t = this.time;

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#060b18');
      sky.addColorStop(0.55, '#0d1830');
      sky.addColorStop(1, '#16233d');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      const moonR = Math.min(w, h) * 0.17;
      ctx.drawImage(this.moonSprite, w * 0.76 - moonR, h * 0.2 - moonR, moonR * 2, moonR * 2);

      if (this.scenery) ctx.drawImage(this.scenery, 0, 0);

      // 雪地闪光
      for (let i = 0; i < this.sparkles.length; i++) {
        const s = this.sparkles[i];
        const a = Math.max(0, Math.sin(t * s.speed + s.phase));
        if (a < 0.55) continue;
        ctx.fillStyle = 'rgba(230,240,255,' + ((a - 0.55) * 1.6).toFixed(3) + ')';
        ctx.fillRect(s.x, s.y, 1.6, 1.6);
      }

      // 雪花(远层先画)
      for (let li = 0; li < FLAKE_LAYERS.length; li++) {
        for (let i = 0; i < this.flakes.length; i++) {
          const f = this.flakes[i];
          if (f.layer !== li) continue;
          ctx.fillStyle = 'rgba(240,246,255,' + f.alpha.toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, TAU);
          ctx.fill();
        }
      }
    }

    particleCount() {
      return this.flakes ? this.flakes.length : 0;
    }
  }

  PU.registerScene(new SnowScene());
})();
