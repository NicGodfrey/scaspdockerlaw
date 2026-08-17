/* ============================================================
 * 场景:流星之夜 Meteor Night
 * 银河背景下的流星雨,偶发明亮火流星并伴随火花。
 * 点击夜空可召唤一阵流星。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;
  const TAU = M.TAU;

  class MeteorScene extends PU.Scene {
    constructor() {
      super({
        id: 'meteors',
        name: '流星之夜',
        nameEn: 'Meteor Night',
        icon: '流',
        hint: '点击夜空,召唤一阵流星雨',
      });
    }

    init(engine) {
      super.init(engine);
      this.starField = new PU.StarField(this.budget(320), { twinkle: 0.75 });
      this.meteors = [];
      this.sparks = new PU.ParticlePool(240);
      this.spawnTimer = 0;
      this.nextSpawn = 0.4;
      this.burstQueue = 0;   // 点击后待发射的流星数量
      this.burstTimer = 0;
      this.flash = 0;
      this.milkyWay = null;
      this.ground = null;
      this.headSprite = PU.Color.makeSoftDot(12, 'rgba(255,255,255,1)', 'rgba(180,210,255,0)');
    }

    dispose() {
      this.starField = null;
      this.meteors = null;
      this.sparks = null;
      this.milkyWay = null;
      this.ground = null;
      this.headSprite = null;
    }

    onResize(w, h) {
      this.starField.resize(w, h);
      this._buildMilkyWay(w, h);
      this._buildGround(w, h);
    }

    /** 银河:对角方向的一串柔光斑块 + 微星 */
    _buildMilkyWay(w, h) {
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, w);
      cv.height = Math.max(1, h);
      const g = cv.getContext('2d');
      const rand = R.seeded(424242);

      const x0 = -w * 0.1, y0 = h * 0.65;
      const x1 = w * 1.1, y1 = h * 0.05;
      const steps = 26;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const cx = M.lerp(x0, x1, t) + (rand() - 0.5) * w * 0.06;
        const cy = M.lerp(y0, y1, t) + (rand() - 0.5) * h * 0.1;
        const radius = (0.5 + rand()) * Math.min(w, h) * 0.13;
        const grad = g.createRadialGradient(cx, cy, 0, cx, cy, radius);
        const warm = rand() < 0.3;
        const col = warm ? '210,190,235' : '170,190,230';
        grad.addColorStop(0, 'rgba(' + col + ',' + (0.05 + rand() * 0.05).toFixed(3) + ')');
        grad.addColorStop(1, 'rgba(' + col + ',0)');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(cx, cy, radius, 0, TAU);
        g.fill();
      }
      // 银河带内的微小星点
      for (let i = 0; i < 700; i++) {
        const t = rand();
        const cx = M.lerp(x0, x1, t) + (rand() - 0.5) * w * 0.16;
        const cy = M.lerp(y0, y1, t) + (rand() - 0.5) * h * 0.16;
        g.fillStyle = 'rgba(255,255,255,' + (0.05 + rand() * 0.22).toFixed(3) + ')';
        g.fillRect(cx, cy, 1, 1);
      }
      this.milkyWay = cv;
    }

    /** 前景:起伏山丘与一棵孤树的剪影 */
    _buildGround(w, h) {
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, w);
      cv.height = Math.max(1, h);
      const g = cv.getContext('2d');
      const noise = new PU.SimplexNoise(R.seeded(777));

      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) {
        const y = h * 0.88 + PU.fbm2(noise, x * 0.0016, 3.3, 3) * h * 0.05;
        g.lineTo(x, y);
      }
      g.lineTo(w, h);
      g.closePath();
      g.fillStyle = '#030508';
      g.fill();

      // 孤树:简单的递归分叉剪影
      const baseX = w * 0.78;
      const baseY = h * 0.885 + PU.fbm2(noise, baseX * 0.0016, 3.3, 3) * h * 0.05;
      const treeH = Math.min(w, h) * 0.13;
      g.strokeStyle = '#030508';
      g.lineCap = 'round';
      const rand = R.seeded(1313);
      const branch = (x, y, angle, len, depth) => {
        if (depth === 0 || len < 2) return;
        const nx = x + Math.cos(angle) * len;
        const ny = y + Math.sin(angle) * len;
        g.lineWidth = depth * 0.9;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(nx, ny);
        g.stroke();
        const spread = 0.45 + rand() * 0.25;
        branch(nx, ny, angle - spread, len * (0.66 + rand() * 0.12), depth - 1);
        branch(nx, ny, angle + spread, len * (0.66 + rand() * 0.12), depth - 1);
        if (rand() < 0.3) {
          branch(nx, ny, angle + (rand() - 0.5) * 0.4, len * 0.6, depth - 1);
        }
      };
      branch(baseX, baseY, -M.HALF_PI, treeH * 0.42, 7);
      this.ground = cv;
    }

    /* ---------------------------------------------------------- */
    _spawnMeteor(nearX) {
      const w = this.w, h = this.h;
      const angle = R.range(TAU * 0.09, TAU * 0.16); // 右下方向
      const speed = R.range(0.9, 1.6) * Math.max(w, h);
      const big = R.chance(0.09);
      const x = nearX === undefined
        ? R.range(-w * 0.15, w * 0.75)
        : nearX + R.range(-w * 0.2, w * 0.2);
      this.meteors.push({
        x: x,
        y: R.range(-h * 0.1, h * 0.35),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        len: R.range(90, 230) * (big ? 1.8 : 1),
        width: big ? R.range(2.6, 3.4) : R.range(1.2, 2),
        hue: R.chance(0.22) ? R.range(160, 200) : R.range(200, 230),
        life: 3,
        big: big,
      });
      if (big) this.flash = Math.max(this.flash, 0.25);
    }

    update(dt, t) {
      this.spawnTimer += dt;
      if (this.spawnTimer >= this.nextSpawn) {
        this.spawnTimer = 0;
        this.nextSpawn = R.range(0.35, 1.2);
        this._spawnMeteor();
      }

      // 点击触发的密集流星
      if (this.burstQueue > 0) {
        this.burstTimer -= dt;
        if (this.burstTimer <= 0) {
          this.burstTimer = 0.09;
          this.burstQueue--;
          this._spawnMeteor(this.burstX);
        }
      }

      const margin = 300;
      for (let i = this.meteors.length - 1; i >= 0; i--) {
        const mt = this.meteors[i];
        mt.x += mt.vx * dt;
        mt.y += mt.vy * dt;
        mt.life -= dt;

        // 火流星沿途洒落火花
        if (mt.big && Math.random() < 0.5) {
          const p = this.sparks.spawn();
          p.x = mt.x + R.range(-4, 4);
          p.y = mt.y + R.range(-4, 4);
          p.vx = mt.vx * 0.06 + R.range(-30, 30);
          p.vy = mt.vy * 0.06 + R.range(-30, 30);
          p.maxLife = p.life = R.range(0.3, 0.7);
          p.size = R.range(0.8, 1.8);
          p.hue = R.range(25, 45);
        }

        if (mt.life <= 0 || mt.x > this.w + margin || mt.y > this.h + margin) {
          this.meteors.splice(i, 1);
        }
      }

      this.sparks.update(dt, (p, step) => {
        p.ay = 120;
        p.integrate(step);
      });

      this.flash = Math.max(0, this.flash - dt * 0.6);
    }

    /* ---------------------------------------------------------- */
    render(ctx) {
      const w = this.w, h = this.h;
      const t = this.time;

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#020310');
      bg.addColorStop(0.7, '#060a1c');
      bg.addColorStop(1, '#0a0f22');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      if (this.milkyWay) ctx.drawImage(this.milkyWay, 0, 0);
      this.starField.render(ctx, t);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 流星:外柔光 + 内亮芯两道渐变线
      for (let i = 0; i < this.meteors.length; i++) {
        const mt = this.meteors[i];
        const dirX = mt.vx, dirY = mt.vy;
        const invLen = 1 / Math.sqrt(dirX * dirX + dirY * dirY);
        const tx = mt.x - dirX * invLen * mt.len;
        const ty = mt.y - dirY * invLen * mt.len;

        const grad = ctx.createLinearGradient(mt.x, mt.y, tx, ty);
        grad.addColorStop(0, 'hsla(' + mt.hue + ',80%,88%,0.95)');
        grad.addColorStop(0.3, 'hsla(' + mt.hue + ',70%,70%,0.45)');
        grad.addColorStop(1, 'hsla(' + mt.hue + ',60%,60%,0)');

        ctx.strokeStyle = grad;
        ctx.lineCap = 'round';
        ctx.lineWidth = mt.width * 2.6;
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.moveTo(mt.x, mt.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        ctx.lineWidth = mt.width;
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(mt.x, mt.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        const hs = mt.big ? 26 : 14;
        ctx.drawImage(this.headSprite, mt.x - hs / 2, mt.y - hs / 2, hs, hs);
      }

      // 火花
      this.sparks.each((p) => {
        ctx.globalAlpha = 1 - p.progress;
        ctx.fillStyle = 'hsl(' + p.hue + ',90%,70%)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, TAU);
        ctx.fill();
      });
      ctx.restore();

      // 火流星划过时的天光
      if (this.flash > 0) {
        ctx.fillStyle = 'rgba(180,200,255,' + (this.flash * 0.18).toFixed(3) + ')';
        ctx.fillRect(0, 0, w, h);
      }

      if (this.ground) ctx.drawImage(this.ground, 0, 0);
    }

    onPointerDown(x) {
      this.burstQueue += R.int(5, 8);
      this.burstX = x;
    }

    particleCount() {
      return this.meteors ? this.meteors.length + this.sparks.count : 0;
    }
  }

  PU.registerScene(new MeteorScene());
})();
