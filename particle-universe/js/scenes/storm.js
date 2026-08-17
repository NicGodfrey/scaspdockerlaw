/* ============================================================
 * 场景:雷暴之夜 Thunderstorm
 * 中点位移算法生成分叉闪电,雨幕受风场吹拂,
 * 雨点落地溅起水花。点击任意位置召唤闪电。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;
  const TAU = M.TAU;

  const BOLT_LIFE = 0.32; // 闪电可见时长(秒)

  class StormScene extends PU.Scene {
    constructor() {
      super({
        id: 'storm',
        name: '雷暴之夜',
        nameEn: 'Thunderstorm',
        icon: '雷',
        hint: '点击任意位置,召唤一道闪电',
      });
    }

    init(engine) {
      super.init(engine);
      this.drops = [];
      this.splashes = new PU.ParticlePool(this.budget(300));
      this.bolts = [];
      this.flash = 0;
      this.boltTimer = 0;
      this.nextBolt = R.range(2, 5);
      this.clouds = null;
      this._buildRain();
    }

    dispose() {
      this.drops = null;
      this.splashes = null;
      this.bolts = null;
      this.clouds = null;
    }

    onResize(w, h) {
      this._buildRain();
      this._buildClouds(w, h);
    }

    _buildRain() {
      this.drops.length = 0;
      const n = this.budget(360);
      for (let i = 0; i < n; i++) {
        this.drops.push(this._resetDrop({}, true));
      }
    }

    _resetDrop(d, anyY) {
      d.x = R.range(-this.w * 0.2, this.w * 1.2);
      d.y = anyY ? R.range(-this.h, this.h) : R.range(-this.h * 0.25, -10);
      d.speed = R.range(880, 1350);
      d.len = d.speed * 0.024;
      d.alpha = M.map(d.speed, 880, 1350, 0.16, 0.42);
      d.groundY = this.h * R.range(0.9, 0.985);
      return d;
    }

    /** 中点位移生成一道折线闪电(含分支) */
    _makeBolt(targetX) {
      const w = this.w, h = this.h;
      const startX = targetX === undefined ? R.range(w * 0.12, w * 0.88) : targetX + R.range(-40, 40);
      const endX = startX + R.range(-w * 0.12, w * 0.12);

      const segments = [];
      const build = (x0, y0, x1, y1, displace, width, isBranch) => {
        if (displace < 6) {
          segments.push({ x0: x0, y0: y0, x1: x1, y1: y1, width: width });
          return;
        }
        const midX = (x0 + x1) / 2 + R.range(-displace, displace);
        const midY = (y0 + y1) / 2 + R.range(-displace, displace) * 0.3;
        build(x0, y0, midX, midY, displace * 0.5, width, isBranch);
        build(midX, midY, x1, y1, displace * 0.5, width, isBranch);
        // 主干上随机长出分支
        if (!isBranch && R.chance(0.18)) {
          const dirX = (x1 - x0) * R.range(0.4, 1.4) + R.range(-displace, displace) * 2;
          const dirY = (y1 - y0) * R.range(0.3, 0.8);
          build(midX, midY, midX + dirX, midY + dirY, displace * 0.42, width * 0.45, true);
        }
      };
      build(startX, h * 0.06, endX, h * 0.92, h * 0.11, 3, false);

      this.bolts.push({
        segments: segments,
        life: BOLT_LIFE,
        hue: R.range(215, 240),
        strikeX: endX,
      });
      this.flash = 1;

      // 落点溅射
      for (let i = 0; i < 14; i++) {
        const p = this.splashes.spawn();
        const a = R.range(-Math.PI, 0);
        const speed = R.range(60, 220);
        p.x = endX;
        p.y = h * 0.92;
        p.vx = Math.cos(a) * speed;
        p.vy = Math.sin(a) * speed;
        p.maxLife = p.life = R.range(0.3, 0.6);
        p.size = R.range(1, 2.2);
        p.hue = 220; p.sat = 60; p.light = 85;
      }
    }

    /** 云层:柔和噪声斑块,预渲染后平铺滚动 */
    _buildClouds(w, h) {
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, w);
      cv.height = Math.round(h * 0.3);
      const g = cv.getContext('2d');
      const rand = R.seeded(505050);
      for (let i = 0; i < 46; i++) {
        const cx = rand() * w;
        const cy = rand() * cv.height * 0.8;
        const cr = (0.35 + rand()) * Math.min(w, h) * 0.12;
        const grad = g.createRadialGradient(cx, cy, 0, cx, cy, cr);
        const shade = 16 + rand() * 14;
        grad.addColorStop(0, 'hsla(228,22%,' + shade + '%,0.5)');
        grad.addColorStop(1, 'hsla(228,22%,' + shade + '%,0)');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(cx, cy, cr, 0, TAU);
        g.fill();
      }
      this.clouds = cv;
    }

    /* ---------------------------------------------------------- */
    update(dt, t) {
      // 自动放电
      this.boltTimer += dt;
      if (this.boltTimer >= this.nextBolt) {
        this.boltTimer = 0;
        this.nextBolt = R.range(2.2, 6);
        this._makeBolt();
      }

      const wind = PU.noise.noise2D(t * 0.15, 8.8) * 150 - 30;

      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        d.x += wind * dt;
        d.y += d.speed * dt;
        if (d.y >= d.groundY) {
          // 落地水花
          for (let s = 0; s < 2; s++) {
            const p = this.splashes.spawn();
            const a = R.range(-Math.PI * 0.85, -Math.PI * 0.15);
            const speed = R.range(40, 130);
            p.x = d.x;
            p.y = d.groundY;
            p.vx = Math.cos(a) * speed + wind * 0.1;
            p.vy = Math.sin(a) * speed;
            p.maxLife = p.life = R.range(0.18, 0.34);
            p.size = R.range(0.8, 1.6);
            p.hue = 215; p.sat = 40; p.light = 75;
          }
          this._resetDrop(d, false);
        }
      }

      this.splashes.update(dt, (p, step) => {
        p.ay = 640;
        p.integrate(step);
      });

      for (let i = this.bolts.length - 1; i >= 0; i--) {
        this.bolts[i].life -= dt;
        if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
      }
      this.flash = Math.max(0, this.flash - dt * 3.4);
    }

    /* ---------------------------------------------------------- */
    render(ctx) {
      const w = this.w, h = this.h;
      const t = this.time;

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0b0e1c');
      bg.addColorStop(0.7, '#131a2c');
      bg.addColorStop(1, '#0a0e18');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 云层双份平铺,缓慢滚动
      if (this.clouds) {
        const scroll = (t * 14) % w;
        ctx.drawImage(this.clouds, -scroll, 0);
        ctx.drawImage(this.clouds, w - scroll, 0);
        // 闪电时云层被点亮
        if (this.flash > 0.02) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = this.flash * 0.55;
          ctx.drawImage(this.clouds, -scroll, 0);
          ctx.drawImage(this.clouds, w - scroll, 0);
          ctx.restore();
        }
      }

      // 地面
      ctx.fillStyle = '#05070d';
      ctx.fillRect(0, h * 0.92, w, h * 0.08);

      // 闪电
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.bolts.length; i++) {
        const bolt = this.bolts[i];
        const lifeFrac = bolt.life / BOLT_LIFE;
        const flicker = (0.55 + 0.45 * Math.random()) * lifeFrac;
        // 外辉光 + 内亮芯
        for (let pass = 0; pass < 2; pass++) {
          ctx.strokeStyle = pass === 0
            ? 'hsla(' + bolt.hue + ',90%,75%,' + (flicker * 0.35).toFixed(3) + ')'
            : 'hsla(' + bolt.hue + ',40%,96%,' + flicker.toFixed(3) + ')';
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (let sIdx = 0; sIdx < bolt.segments.length; sIdx++) {
            const seg = bolt.segments[sIdx];
            ctx.moveTo(seg.x0, seg.y0);
            ctx.lineTo(seg.x1, seg.y1);
          }
          ctx.lineWidth = pass === 0 ? 7 : 1.8;
          ctx.stroke();
        }
        // 落点辉光
        const glowA = flicker * 0.5;
        const grad = ctx.createRadialGradient(bolt.strikeX, h * 0.92, 0, bolt.strikeX, h * 0.92, 90);
        grad.addColorStop(0, 'hsla(' + bolt.hue + ',80%,80%,' + glowA.toFixed(3) + ')');
        grad.addColorStop(1, 'hsla(' + bolt.hue + ',80%,80%,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(bolt.strikeX - 90, h * 0.92 - 90, 180, 100);
      }
      ctx.restore();

      // 雨幕
      const wind = PU.noise.noise2D(t * 0.15, 8.8) * 150 - 30;
      const slant = wind * 0.024;
      ctx.strokeStyle = 'rgba(170,195,230,1)';
      ctx.lineWidth = 1;
      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        if (d.y < -d.len || d.y > d.groundY) continue;
        ctx.globalAlpha = d.alpha;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - slant, d.y - d.len);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 水花
      this.splashes.each((p) => {
        ctx.globalAlpha = (1 - p.progress) * 0.8;
        ctx.fillStyle = 'hsl(' + p.hue + ',' + p.sat + '%,' + p.light + '%)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, TAU);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // 全屏电光
      if (this.flash > 0.01) {
        ctx.fillStyle = 'rgba(200,215,255,' + (this.flash * 0.16).toFixed(3) + ')';
        ctx.fillRect(0, 0, w, h);
      }
    }

    onPointerDown(x) {
      this._makeBolt(x);
    }

    particleCount() {
      return this.drops ? this.drops.length + this.splashes.count : 0;
    }
  }

  PU.registerScene(new StormScene());
})();
