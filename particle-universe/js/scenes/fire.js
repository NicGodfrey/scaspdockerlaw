/* ============================================================
 * 场景:篝火 Campfire
 * 噪声湍流驱动的火焰粒子,由白黄经橙红渐变熄灭,
 * 伴随袅袅青烟与迸溅火星。点击拨火,溅起一蓬火星。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;
  const TAU = M.TAU;

  // 火焰颜色随生命进度的渐变带
  const FIRE_STOPS = [
    { t: 0, color: { r: 255, g: 244, b: 200 } },
    { t: 0.22, color: { r: 255, g: 208, b: 96 } },
    { t: 0.48, color: { r: 250, g: 138, b: 40 } },
    { t: 0.74, color: { r: 200, g: 62, b: 22 } },
    { t: 1, color: { r: 90, g: 26, b: 14 } },
  ];

  class CampfireScene extends PU.Scene {
    constructor() {
      super({
        id: 'fire',
        name: '篝火',
        nameEn: 'Campfire',
        icon: '火',
        hint: '点击篝火,拨起一蓬火星',
      });
    }

    init(engine) {
      super.init(engine);
      this.flames = new PU.ParticlePool(this.budget(560));
      this.smoke = new PU.ParticlePool(this.budget(120));
      this.sparks = new PU.ParticlePool(160);
      this.fireLUT = PU.Color.buildLUT(FIRE_STOPS);
      this.glowSprite = PU.Color.makeGlowSprite(150, [
        [0, 'rgba(255,170,70,0.5)'],
        [0.4, 'rgba(255,120,40,0.18)'],
        [1, 'rgba(255,90,30,0)'],
      ]);
      this.flameAccum = 0;
      this.smokeAccum = 0;
      this.sparkTimer = 0;
    }

    dispose() {
      this.flames = null;
      this.smoke = null;
      this.sparks = null;
      this.fireLUT = null;
      this.glowSprite = null;
    }

    get fireX() { return this.w / 2; }
    get fireY() { return this.h * 0.78; }

    /* ---------------------------------------------------------- */
    _spawnFlame() {
      const p = this.flames.spawn();
      const spread = R.gaussian(0, 13);
      p.x = this.fireX + spread;
      p.y = this.fireY + R.range(-4, 4);
      p.vx = R.range(-10, 10);
      // 中心的火苗窜得更高
      const centrality = 1 - Math.min(1, Math.abs(spread) / 30);
      p.vy = -R.range(58, 130) * (0.55 + 0.45 * centrality);
      p.maxLife = p.life = R.range(0.55, 1.25) * (0.6 + 0.4 * centrality);
      p.size = R.range(3.2, 7);
      p.sizeEnd = 0.6;
      p.data = { turbSeed: R.range(0, 100) };
    }

    _spawnSmoke() {
      const p = this.smoke.spawn();
      p.x = this.fireX + R.range(-10, 10);
      p.y = this.fireY - this.h * 0.16 + R.range(-10, 10);
      p.vx = R.range(-6, 6);
      p.vy = -R.range(22, 44);
      p.maxLife = p.life = R.range(2.2, 4);
      p.size = R.range(6, 12);
      p.sizeEnd = R.range(26, 44);
      p.data = { turbSeed: R.range(0, 100) };
    }

    _spawnSpark(burst) {
      const p = this.sparks.spawn();
      p.x = this.fireX + R.range(-14, 14);
      p.y = this.fireY - R.range(0, 30);
      p.vx = R.range(-60, 60) * (burst ? 1.8 : 1);
      p.vy = -R.range(120, 300) * (burst ? 1.25 : 1);
      p.maxLife = p.life = R.range(0.7, 1.7);
      p.size = R.range(0.9, 1.8);
      p.drag = 0.55;
      p.data = { turbSeed: R.range(0, 100), flickPhase: R.range(0, TAU) };
    }

    /* ---------------------------------------------------------- */
    update(dt, t) {
      const noise = PU.noise;

      // 火焰生成速率与画布规模挂钩
      this.flameAccum += dt * this.budget(300);
      while (this.flameAccum >= 1) {
        this.flameAccum -= 1;
        this._spawnFlame();
      }

      this.smokeAccum += dt * 24;
      while (this.smokeAccum >= 1) {
        this.smokeAccum -= 1;
        this._spawnSmoke();
      }

      this.sparkTimer -= dt;
      if (this.sparkTimer <= 0) {
        this.sparkTimer = R.range(0.1, 0.5);
        this._spawnSpark(false);
      }

      this.flames.update(dt, (p, step) => {
        // 噪声湍流让火舌左右舔动
        const turb = noise.noise3D(p.x * 0.012, p.y * 0.012, t * 0.9 + p.data.turbSeed);
        p.vx += turb * 260 * step;
        p.vx *= Math.exp(-3 * step);
        p.vy -= 26 * step; // 热浮升
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.life -= step;
      });

      this.smoke.update(dt, (p, step) => {
        const drift = noise.noise3D(p.x * 0.005, p.y * 0.005, t * 0.3 + p.data.turbSeed);
        p.x += (p.vx + drift * 30) * step;
        p.y += p.vy * step;
        p.life -= step;
      });

      this.sparks.update(dt, (p, step) => {
        const turb = noise.noise3D(p.x * 0.02, p.y * 0.02, t * 1.4 + p.data.turbSeed);
        p.vx += turb * 200 * step;
        p.ay = -40; // 火星随热气略向上漂
        p.integrate(step);
      });
    }

    /* ---------------------------------------------------------- */
    render(ctx) {
      const w = this.w, h = this.h;
      const t = this.time;
      const fx = this.fireX, fy = this.fireY;

      // 夜色背景
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#040308');
      bg.addColorStop(0.7, '#0a0608');
      bg.addColorStop(1, '#120a08');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 地面与火光反照
      ctx.fillStyle = '#0d0a09';
      ctx.beginPath();
      ctx.ellipse(fx, fy + 16, w * 0.4, 26, 0, 0, TAU);
      ctx.fill();

      const flick = 0.8 + 0.2 * PU.noise.noise2D(t * 2.8, 1.1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 环境光晕
      const glowR = Math.min(w, h) * 0.5 * flick;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(this.glowSprite, fx - glowR, fy - glowR * 0.9, glowR * 2, glowR * 1.6);

      // 烟(普通合成模式下更像烟,先恢复)
      ctx.restore();
      for (let i = 0; i < this.smoke.count; i++) {
        const p = this.smoke.items[i];
        const prog = p.progress;
        const alpha = Math.sin(prog * Math.PI) * 0.1;
        ctx.fillStyle = 'rgba(150,150,160,' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.currentSize, 0, TAU);
        ctx.fill();
      }

      // 柴堆
      this._renderLogs(ctx, fx, fy);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 火焰粒子:LUT 取色
      const lut = this.fireLUT;
      for (let i = 0; i < this.flames.count; i++) {
        const p = this.flames.items[i];
        const prog = p.progress;
        const c = lut[M.clamp((prog * 255) | 0, 0, 255)];
        const alpha = (1 - prog) * 0.5;
        ctx.fillStyle = 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.currentSize, 0, TAU);
        ctx.fill();
      }

      // 火星:末期闪烁
      for (let i = 0; i < this.sparks.count; i++) {
        const p = this.sparks.items[i];
        const prog = p.progress;
        let alpha = 1 - prog * prog;
        if (prog > 0.55) {
          alpha *= 0.5 + 0.5 * Math.sin(t * 26 + p.data.flickPhase);
        }
        if (alpha <= 0.02) continue;
        ctx.fillStyle = 'rgba(255,200,120,' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    /** 交叉的柴木与木身上的余烬纹 */
    _renderLogs(ctx, fx, fy) {
      const logs = [
        { dx: -46, dy: 12, angle: -0.32, len: 96 },
        { dx: 44, dy: 12, angle: Math.PI + 0.34, len: 100 },
        { dx: -2, dy: 18, angle: -0.06, len: 108 },
      ];
      for (let i = 0; i < logs.length; i++) {
        const L = logs[i];
        ctx.save();
        ctx.translate(fx + L.dx, fy + L.dy);
        ctx.rotate(L.angle);
        ctx.fillStyle = '#241310';
        this._roundRect(ctx, -L.len / 2, -7, L.len, 14, 7);
        ctx.fill();
        // 靠近火心一端的余烬
        const emberGrad = ctx.createLinearGradient(-L.len / 2, 0, L.len / 2, 0);
        emberGrad.addColorStop(0, 'rgba(255,110,40,0)');
        emberGrad.addColorStop(0.5, 'rgba(255,110,40,0.05)');
        emberGrad.addColorStop(1, 'rgba(255,140,50,' + (0.28 + 0.14 * Math.sin(this.time * 3 + i * 2.1)).toFixed(3) + ')');
        ctx.fillStyle = emberGrad;
        this._roundRect(ctx, -L.len / 2, -7, L.len, 14, 7);
        ctx.fill();
        ctx.restore();
      }
    }

    _roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    onPointerDown() {
      for (let i = 0; i < 22; i++) this._spawnSpark(true);
    }

    particleCount() {
      return this.flames
        ? this.flames.count + this.smoke.count + this.sparks.count
        : 0;
    }
  }

  PU.registerScene(new CampfireScene());
})();
