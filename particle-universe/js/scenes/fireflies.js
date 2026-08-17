/* ============================================================
 * 场景:萤火之森 Firefly Grove
 * 噪声风场中游荡的萤火虫在草甸上明灭,
 * 草叶随风摇曳。萤火虫会被指针的光吸引。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;
  const TAU = M.TAU;

  class FireflyScene extends PU.Scene {
    constructor() {
      super({
        id: 'fireflies',
        name: '萤火之森',
        nameEn: 'Firefly Grove',
        icon: '萤',
        hint: '移动指针,萤火虫会向光聚拢',
      });
    }

    init(engine) {
      super.init(engine);
      this.flies = [];
      this.grass = [];
      this.treeLayer = null;
      this.glowSprite = PU.Color.makeGlowSprite(26, [
        [0, 'rgba(235,255,170,1)'],
        [0.25, 'rgba(205,245,120,0.7)'],
        [0.6, 'rgba(160,220,80,0.2)'],
        [1, 'rgba(140,200,60,0)'],
      ]);
      const n = this.budget(64);
      for (let i = 0; i < n; i++) {
        this.flies.push({
          x: R.range(0, this.w),
          y: R.range(this.h * 0.25, this.h * 0.9),
          vx: 0, vy: 0,
          seed: R.range(0, 1000),
          blinkPhase: R.range(0, TAU),
          blinkSpeed: R.range(0.5, 1.4),
          size: R.range(0.7, 1.35),
          depth: R.range(0.5, 1), // 越小越远越暗
        });
      }
    }

    dispose() {
      this.flies = null;
      this.grass = null;
      this.treeLayer = null;
      this.glowSprite = null;
    }

    onResize(w, h) {
      this._buildTrees(w, h);
      this._buildGrass(w, h);
    }

    /** 远处的树影(圆冠剪影,静态) */
    _buildTrees(w, h) {
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, w);
      cv.height = Math.max(1, h);
      const g = cv.getContext('2d');
      const rand = R.seeded(272727);

      let x = -30;
      while (x < w + 60) {
        const treeH = h * (0.2 + rand() * 0.24);
        const baseY = h * 0.92;
        const crownR = treeH * (0.32 + rand() * 0.14);
        const shade = 6 + rand() * 5;
        g.fillStyle = 'hsl(150,28%,' + shade + '%)';
        g.fillRect(x - treeH * 0.03, baseY - treeH * 0.6, treeH * 0.06, treeH * 0.6);
        // 层叠圆冠
        for (let c = 0; c < 4; c++) {
          const cy = baseY - treeH * (0.5 + c * 0.14);
          const cr = crownR * (1 - c * 0.16);
          g.beginPath();
          g.arc(x + (rand() - 0.5) * crownR * 0.5, cy, cr, 0, TAU);
          g.fill();
        }
        x += crownR * 2 + rand() * w * 0.08;
      }
      this.treeLayer = cv;
    }

    /** 草叶:底部一排可摇曳的二次曲线 */
    _buildGrass(w, h) {
      this.grass.length = 0;
      const n = Math.round(w / 7);
      for (let i = 0; i < n; i++) {
        this.grass.push({
          x: (i / n) * w + R.range(-3, 3),
          len: h * R.range(0.04, 0.11),
          lean: R.range(-0.25, 0.25),
          swayPhase: R.range(0, TAU),
          swayAmp: R.range(0.08, 0.22),
          shade: R.range(10, 22),
          width: R.range(1, 2.2),
        });
      }
    }

    /* ---------------------------------------------------------- */
    update(dt, t) {
      const pt = this.pointer;
      const noise = PU.noise;

      for (let i = 0; i < this.flies.length; i++) {
        const f = this.flies[i];
        // 噪声风场决定游荡方向
        const wanderAngle = noise.noise3D(f.x * 0.0022, f.y * 0.0022, t * 0.16 + f.seed) * TAU * 1.5;
        const wanderSpeed = 26 * f.depth;
        let ax = Math.cos(wanderAngle) * wanderSpeed;
        let ay = Math.sin(wanderAngle) * wanderSpeed * 0.7;

        // 向指针聚拢
        if (pt.inside) {
          const dx = pt.x - f.x, dy = pt.y - f.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 260 * 260 && d2 > 30 * 30) {
            const d = Math.sqrt(d2);
            const pull = M.mapClamp(d, 30, 260, 34, 6);
            ax += (dx / d) * pull;
            ay += (dy / d) * pull;
          }
        }

        f.vx = M.damp(f.vx, ax, 1.6, dt);
        f.vy = M.damp(f.vy, ay, 1.6, dt);
        f.x += f.vx * dt;
        f.y += f.vy * dt;

        // 柔性边界
        if (f.x < -20) f.x = this.w + 20;
        if (f.x > this.w + 20) f.x = -20;
        f.y = M.clamp(f.y, this.h * 0.12, this.h * 0.96);
      }
    }

    /* ---------------------------------------------------------- */
    render(ctx) {
      const w = this.w, h = this.h;
      const t = this.time;

      // 深林夜色
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#020a0c');
      bg.addColorStop(0.55, '#052018');
      bg.addColorStop(1, '#07130c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 一点月色透过林隙
      const beam = ctx.createRadialGradient(w * 0.3, 0, 0, w * 0.3, 0, h * 0.9);
      beam.addColorStop(0, 'rgba(150,200,170,0.1)');
      beam.addColorStop(1, 'rgba(150,200,170,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, w, h);

      if (this.treeLayer) ctx.drawImage(this.treeLayer, 0, 0);

      // 地面
      ctx.fillStyle = '#04100a';
      ctx.fillRect(0, h * 0.92, w, h * 0.08);

      // 草叶摇曳
      for (let i = 0; i < this.grass.length; i++) {
        const gb = this.grass[i];
        const sway = gb.lean + Math.sin(t * 1.2 + gb.swayPhase + gb.x * 0.01) * gb.swayAmp;
        const baseY = h * 0.94;
        const tipX = gb.x + Math.sin(sway) * gb.len;
        const tipY = baseY - Math.cos(sway) * gb.len;
        ctx.strokeStyle = 'hsl(140,35%,' + gb.shade + '%)';
        ctx.lineWidth = gb.width;
        ctx.beginPath();
        ctx.moveTo(gb.x, baseY);
        ctx.quadraticCurveTo(gb.x + Math.sin(sway) * gb.len * 0.3, baseY - gb.len * 0.6, tipX, tipY);
        ctx.stroke();
      }

      // 萤火虫
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.flies.length; i++) {
        const f = this.flies[i];
        // 闪烁曲线:sin 的高次幂,营造"呼吸式"明灭
        const raw = Math.sin(t * f.blinkSpeed * TAU * 0.5 + f.blinkPhase);
        const bright = Math.pow(Math.max(0, raw), 3);
        if (bright < 0.02) continue;
        const gs = (10 + 26 * bright) * f.size * f.depth;
        ctx.globalAlpha = bright * f.depth;
        ctx.drawImage(this.glowSprite, f.x - gs / 2, f.y - gs / 2, gs, gs);
        // 亮芯
        ctx.globalAlpha = bright;
        ctx.fillStyle = 'rgba(250,255,210,0.95)';
        ctx.beginPath();
        ctx.arc(f.x, f.y, 1.1 * f.size, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    particleCount() {
      return this.flies ? this.flies.length : 0;
    }
  }

  PU.registerScene(new FireflyScene());
})();
