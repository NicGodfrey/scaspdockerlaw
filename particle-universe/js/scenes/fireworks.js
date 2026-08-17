/* ============================================================
 * 场景:烟花盛宴 Fireworks Festival
 * 城市天际线上空的烟花秀。五种弹型:牡丹、光环、垂柳、
 * 炸响蜂、心形。点击/触摸夜空可在指定位置发射。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;
  const TAU = M.TAU;

  const ROCKET_GRAVITY = 230;
  const PARTICLE_GRAVITY = 62;
  const TYPES = ['peony', 'ring', 'willow', 'crackle', 'heart'];
  const TYPE_WEIGHTS = [0.34, 0.2, 0.2, 0.16, 0.1];

  class FireworksScene extends PU.Scene {
    constructor() {
      super({
        id: 'fireworks',
        name: '烟花盛宴',
        nameEn: 'Fireworks Festival',
        icon: '焰',
        hint: '点击夜空,在指定位置绽放烟花',
      });
    }

    init(engine) {
      super.init(engine);
      this.pool = new PU.ParticlePool(this.budget(2600));
      this.rockets = [];
      this.flashes = [];
      this.launchTimer = 0;
      this.nextLaunch = 0.5;
      this.starField = new PU.StarField(this.budget(150), { twinkle: 0.8, maxYRatio: 0.7 });
      this.glow = PU.Color.makeSoftDot(14, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
      this.flashSprite = PU.Color.makeGlowSprite(128, [
        [0, 'rgba(255,240,220,0.55)'],
        [0.4, 'rgba(255,220,180,0.22)'],
        [1, 'rgba(255,200,150,0)'],
      ]);
      this.skyline = null;
    }

    dispose() {
      this.pool = null;
      this.rockets = null;
      this.flashes = null;
      this.starField = null;
      this.skyline = null;
      this.glow = null;
      this.flashSprite = null;
    }

    onResize(w, h) {
      this.starField.resize(w, h);
      this._buildSkyline(w, h);
    }

    /** 预渲染城市天际线到离屏画布 */
    _buildSkyline(w, h) {
      const rand = R.seeded(20260817);
      const skyH = Math.round(h * 0.24);
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, w);
      cv.height = skyH;
      const g = cv.getContext('2d');

      let x = -10;
      while (x < w + 10) {
        const bw = 34 + rand() * 62;
        const bh = skyH * (0.25 + rand() * 0.68);
        const top = skyH - bh;
        g.fillStyle = '#04050c';
        g.fillRect(x, top, bw, bh);

        // 天线
        if (rand() < 0.22) {
          g.fillRect(x + bw / 2 - 1, top - 14, 2, 14);
        }
        // 亮着的窗户
        g.fillStyle = 'rgba(255,214,140,0.5)';
        const cols = Math.floor((bw - 8) / 10);
        const rows = Math.floor((bh - 10) / 13);
        for (let cxi = 0; cxi < cols; cxi++) {
          for (let ryi = 0; ryi < rows; ryi++) {
            if (rand() < 0.24) {
              g.fillRect(x + 5 + cxi * 10, top + 6 + ryi * 13, 4, 5);
            }
          }
        }
        x += bw + 2;
      }
      this.skyline = cv;
    }

    /* ---------------------------------------------------------- */
    _launchRocket(targetX, targetY) {
      const h = this.h;
      const startX = targetX === undefined
        ? R.range(this.w * 0.15, this.w * 0.85)
        : targetX + R.range(-30, 30);
      const apexY = targetY === undefined
        ? R.range(h * 0.14, h * 0.45)
        : Math.min(targetY, h * 0.75);

      const rise = h - apexY;
      const vy = -Math.sqrt(2 * ROCKET_GRAVITY * rise);
      this.rockets.push({
        x: startX,
        y: h,
        vx: R.range(-18, 18),
        vy: vy,
        hue: R.range(0, 360),
        type: R.weightedPick(TYPES, TYPE_WEIGHTS),
      });
    }

    _explode(x, y, hue, type) {
      const pool = this.pool;
      const scale = M.clamp(Math.min(this.w, this.h) / 720, 0.7, 1.3);

      if (type === 'peony') {
        const n = R.int(130, 190);
        const duo = R.chance(0.4) ? R.range(30, 70) : 0;
        for (let i = 0; i < n; i++) {
          const p = pool.spawn();
          const a = Math.random() * TAU;
          const speed = R.gaussian(215, 55) * scale;
          p.x = x; p.y = y;
          p.vx = Math.cos(a) * speed;
          p.vy = Math.sin(a) * speed;
          p.maxLife = p.life = R.range(1.1, 1.9);
          p.size = R.range(1.6, 3);
          p.drag = 0.12;
          p.hue = (hue + (R.chance(0.5) ? duo : 0)) % 360;
          p.sat = 95; p.light = R.range(58, 72);
          p.data = { kind: 'dot' };
        }
      } else if (type === 'ring') {
        const n = R.int(90, 130);
        const tilt = R.range(0.35, 1);
        const rot = Math.random() * TAU;
        for (let i = 0; i < n; i++) {
          const p = pool.spawn();
          const a = (i / n) * TAU;
          const speed = 250 * scale * (1 + R.range(-0.03, 0.03));
          // 椭圆环模拟三维倾斜
          const ex = Math.cos(a) * speed;
          const ey = Math.sin(a) * speed * tilt;
          p.x = x; p.y = y;
          p.vx = ex * Math.cos(rot) - ey * Math.sin(rot);
          p.vy = ex * Math.sin(rot) + ey * Math.cos(rot);
          p.maxLife = p.life = R.range(1.2, 1.7);
          p.size = R.range(1.8, 2.6);
          p.drag = 0.1;
          p.hue = hue; p.sat = 100; p.light = 65;
          p.data = { kind: 'dot' };
        }
      } else if (type === 'willow') {
        const n = R.int(90, 120);
        for (let i = 0; i < n; i++) {
          const p = pool.spawn();
          const a = Math.random() * TAU;
          const speed = R.gaussian(150, 40) * scale;
          p.x = x; p.y = y;
          p.vx = Math.cos(a) * speed;
          p.vy = Math.sin(a) * speed - 30;
          p.maxLife = p.life = R.range(2.2, 3.4);
          p.size = R.range(1.4, 2.2);
          p.drag = 0.5;
          p.hue = R.range(38, 50); p.sat = 90; p.light = R.range(60, 75);
          p.data = { kind: 'streak' };
        }
      } else if (type === 'crackle') {
        const n = R.int(60, 85);
        for (let i = 0; i < n; i++) {
          const p = pool.spawn();
          const a = Math.random() * TAU;
          const speed = R.gaussian(185, 45) * scale;
          p.x = x; p.y = y;
          p.vx = Math.cos(a) * speed;
          p.vy = Math.sin(a) * speed;
          p.maxLife = p.life = R.range(0.8, 1.2);
          p.size = R.range(1.8, 2.6);
          p.drag = 0.14;
          p.hue = hue; p.sat = 85; p.light = 66;
          p.data = { kind: 'popper', popped: false };
        }
      } else if (type === 'heart') {
        const n = 110;
        const rot = R.range(-0.25, 0.25);
        for (let i = 0; i < n; i++) {
          const p = pool.spawn();
          const a = (i / n) * TAU;
          // 经典心形参数曲线,归一化后作为初速度方向
          let hx = 16 * Math.pow(Math.sin(a), 3);
          let hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
          hx /= 17; hy /= 17;
          const speed = 235 * scale;
          const rx = hx * Math.cos(rot) - hy * Math.sin(rot);
          const ry = hx * Math.sin(rot) + hy * Math.cos(rot);
          p.x = x; p.y = y;
          p.vx = rx * speed * R.range(0.97, 1.03);
          p.vy = ry * speed * R.range(0.97, 1.03);
          p.maxLife = p.life = R.range(1.3, 1.8);
          p.size = R.range(1.8, 2.6);
          p.drag = 0.08;
          p.hue = R.pick([340, 350, 0]); p.sat = 95; p.light = 68;
          p.data = { kind: 'dot' };
        }
      }

      this.flashes.push({ x: x, y: y, r: 190 * scale, alpha: 0.85 });
    }

    /** 炸响蜂的二级爆裂 */
    _pop(px, py) {
      for (let i = 0; i < 5; i++) {
        const p = this.pool.spawn();
        const a = Math.random() * TAU;
        const speed = R.range(30, 95);
        p.x = px; p.y = py;
        p.vx = Math.cos(a) * speed;
        p.vy = Math.sin(a) * speed;
        p.maxLife = p.life = R.range(0.25, 0.45);
        p.size = R.range(1, 1.8);
        p.hue = 50; p.sat = 30; p.light = 88;
        p.data = { kind: 'dot' };
      }
    }

    /* ---------------------------------------------------------- */
    update(dt, t) {
      // 自动发射
      this.launchTimer += dt;
      if (this.launchTimer >= this.nextLaunch && this.rockets.length < 5) {
        this.launchTimer = 0;
        this.nextLaunch = R.range(0.65, 1.5);
        this._launchRocket();
      }

      // 火箭上升
      for (let i = this.rockets.length - 1; i >= 0; i--) {
        const rk = this.rockets[i];
        rk.vy += ROCKET_GRAVITY * dt;
        rk.x += rk.vx * dt;
        rk.y += rk.vy * dt;

        // 尾焰
        for (let s = 0; s < 2; s++) {
          const p = this.pool.spawn();
          p.x = rk.x + R.range(-1.5, 1.5);
          p.y = rk.y + R.range(0, 6);
          p.vx = R.range(-14, 14);
          p.vy = R.range(24, 60);
          p.maxLife = p.life = R.range(0.25, 0.5);
          p.size = R.range(1, 2);
          p.hue = 34; p.sat = 95; p.light = 62;
          p.data = { kind: 'dot' };
        }

        // 到达顶点即引爆
        if (rk.vy >= -35) {
          this._explode(rk.x, rk.y, rk.hue, rk.type);
          this.rockets.splice(i, 1);
        }
      }

      // 粒子推进
      this.pool.update(dt, (p, step) => {
        p.ay = PARTICLE_GRAVITY;
        p.integrate(step);
        if (p.data && p.data.kind === 'popper' && !p.data.popped && p.progress > 0.72) {
          p.data.popped = true;
          this._pop(p.x, p.y);
        }
      });

      // 闪光衰减
      for (let i = this.flashes.length - 1; i >= 0; i--) {
        this.flashes[i].alpha -= dt * 2.1;
        if (this.flashes[i].alpha <= 0) this.flashes.splice(i, 1);
      }
    }

    /* ---------------------------------------------------------- */
    render(ctx) {
      const w = this.w, h = this.h;

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#010208');
      bg.addColorStop(0.65, '#070b1a');
      bg.addColorStop(1, '#0d1226');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      this.starField.render(ctx, this.time, 0.8);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 爆炸闪光
      for (let i = 0; i < this.flashes.length; i++) {
        const f = this.flashes[i];
        ctx.globalAlpha = f.alpha * 0.8;
        ctx.drawImage(this.flashSprite, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
      }

      // 烟花粒子
      const pool = this.pool;
      for (let i = 0; i < pool.count; i++) {
        const p = pool.items[i];
        const prog = p.progress;
        let alpha = 1 - prog * prog;
        // 收尾闪烁
        if (prog > 0.72 && Math.random() < 0.28) alpha *= 0.25;

        if (p.data && p.data.kind === 'streak') {
          ctx.globalAlpha = alpha * 0.9;
          ctx.strokeStyle = 'hsl(' + p.hue + ',' + p.sat + '%,' + p.light + '%)';
          ctx.lineWidth = p.size;
          ctx.beginPath();
          ctx.moveTo(p.x - p.vx * 0.06, p.y - p.vy * 0.06);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        } else {
          ctx.globalAlpha = alpha;
          const sz = p.currentSize * 4.4;
          ctx.fillStyle = 'hsl(' + p.hue + ',' + p.sat + '%,' + p.light + '%)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.currentSize, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = alpha * 0.55;
          ctx.drawImage(this.glow, p.x - sz / 2, p.y - sz / 2, sz, sz);
        }
      }

      // 火箭亮头
      ctx.globalAlpha = 1;
      for (let i = 0; i < this.rockets.length; i++) {
        const rk = this.rockets[i];
        ctx.fillStyle = '#fff6da';
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, 2.2, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // 前景天际线
      if (this.skyline) {
        ctx.drawImage(this.skyline, 0, h - this.skyline.height);
      }
    }

    onPointerDown(x, y) {
      this._launchRocket(x, y);
    }

    particleCount() {
      return this.pool ? this.pool.count : 0;
    }
  }

  PU.registerScene(new FireworksScene());
})();
