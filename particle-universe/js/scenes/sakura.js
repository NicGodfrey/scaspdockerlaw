/* ============================================================
 * 场景:樱花纷飞 Sakura Drift
 * 晨光中的樱枝伸入画面,花瓣带着旋转与摆动飘落。
 * 点击可绽放一阵花瓣雨。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;
  const TAU = M.TAU;

  const PETAL_HUES = [340, 345, 350, 335];

  class SakuraScene extends PU.Scene {
    constructor() {
      super({
        id: 'sakura',
        name: '樱花纷飞',
        nameEn: 'Sakura Drift',
        icon: '樱',
        hint: '点击画面,绽放一阵花瓣雨',
      });
    }

    init(engine) {
      super.init(engine);
      this.petals = new PU.ParticlePool(this.budget(300));
      this.branchLayer = null;
      this.blossoms = [];   // 花瓣的出生点(枝头花簇)
      this.spawnAccum = 0;
      this.sunSprite = PU.Color.makeGlowSprite(160, [
        [0, 'rgba(255,240,215,0.9)'],
        [0.3, 'rgba(255,225,195,0.4)'],
        [1, 'rgba(255,210,180,0)'],
      ]);
    }

    dispose() {
      this.petals = null;
      this.branchLayer = null;
      this.blossoms = null;
      this.sunSprite = null;
    }

    onResize(w, h) {
      this._buildBranch(w, h);
    }

    /** 从右上角伸入的樱枝(静态预渲染),同时收集花簇位置 */
    _buildBranch(w, h) {
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, w);
      cv.height = Math.max(1, h);
      const g = cv.getContext('2d');
      const rand = R.seeded(31415926);
      this.blossoms.length = 0;
      const blossoms = this.blossoms;

      g.lineCap = 'round';

      const drawBranch = (x, y, angle, len, depth) => {
        if (depth === 0 || len < 6) {
          // 枝头花簇:数朵重叠小圆
          const clusterN = 4 + (rand() * 4) | 0;
          for (let i = 0; i < clusterN; i++) {
            const bx = x + (rand() - 0.5) * 22;
            const by = y + (rand() - 0.5) * 22;
            const br = 3 + rand() * 5.5;
            const hue = PETAL_HUES[(rand() * PETAL_HUES.length) | 0];
            const light = 78 + rand() * 14;
            g.fillStyle = 'hsla(' + hue + ',65%,' + light + '%,' + (0.5 + rand() * 0.4).toFixed(2) + ')';
            g.beginPath();
            g.arc(bx, by, br, 0, TAU);
            g.fill();
            blossoms.push({ x: bx, y: by });
          }
          return;
        }
        const nx = x + Math.cos(angle) * len;
        const ny = y + Math.sin(angle) * len;
        g.strokeStyle = 'hsl(345,18%,' + (16 + depth * 1.4) + '%)';
        g.lineWidth = Math.max(1, depth * 1.9);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(nx, ny);
        g.stroke();

        const spread = 0.35 + rand() * 0.3;
        drawBranch(nx, ny, angle - spread, len * (0.62 + rand() * 0.16), depth - 1);
        drawBranch(nx, ny, angle + spread * 0.7, len * (0.62 + rand() * 0.16), depth - 1);
        if (rand() < 0.4) {
          drawBranch(nx, ny, angle + (rand() - 0.5) * 0.7, len * 0.52, depth - 1);
        }
      };

      // 主枝自右上角斜向伸入
      const startLen = Math.min(w, h) * 0.16;
      drawBranch(w + 10, h * 0.06, Math.PI * 0.86, startLen, 7);
      this.branchLayer = cv;
    }

    /* ---------------------------------------------------------- */
    _spawnPetal(x, y, burst) {
      const p = this.petals.spawn();
      p.x = x;
      p.y = y;
      p.vx = burst ? R.range(-90, 90) : R.range(-14, 6);
      p.vy = burst ? R.range(-70, 50) : R.range(8, 26);
      p.maxLife = p.life = R.range(5, 9);
      p.size = R.range(2.4, 4.4);
      p.hue = R.pick(PETAL_HUES);
      p.light = R.range(80, 92);
      p.rotation = R.range(0, TAU);
      p.spin = R.range(-3, 3);
      p.data = {
        swayPhase: R.range(0, TAU),
        swaySpeed: R.range(1.4, 2.6),
        swayAmp: R.range(14, 40),
        flutter: R.range(0.5, 1),
      };
    }

    update(dt, t) {
      // 从花簇持续飘落
      if (this.blossoms.length > 0) {
        this.spawnAccum += dt * 14;
        while (this.spawnAccum >= 1) {
          this.spawnAccum -= 1;
          const b = R.pick(this.blossoms);
          this._spawnPetal(b.x + R.range(-4, 4), b.y + R.range(-4, 4), false);
        }
      }

      const wind = PU.noise.noise2D(t * 0.1, 77.7) * 30 - 16;

      this.petals.update(dt, (p, step) => {
        const d = p.data;
        // 飘摆:横向正弦 + 下落速度随姿态波动(树叶飘落的"荡秋千"感)
        const sway = Math.sin(t * d.swaySpeed + d.swayPhase);
        p.x += (p.vx + wind + sway * d.swayAmp) * step;
        p.y += (p.vy + Math.abs(Math.cos(t * d.swaySpeed + d.swayPhase)) * 26 * d.flutter) * step;
        p.vy = Math.min(p.vy + 14 * step, 44);
        p.rotation += (p.spin + sway * 2.2) * step;
        p.life -= step;
        if (p.y > this.h + 12) p.life = 0;
      });
    }

    /* ---------------------------------------------------------- */
    render(ctx) {
      const w = this.w, h = this.h;

      // 晨空
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#f7d9d4');
      sky.addColorStop(0.45, '#f4c9c4');
      sky.addColorStop(0.75, '#e8b4b8');
      sky.addColorStop(1, '#d9a3b0');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // 晨光
      const sunR = Math.min(w, h) * 0.34;
      ctx.drawImage(this.sunSprite, w * 0.2 - sunR, h * 0.26 - sunR, sunR * 2, sunR * 2);

      // 远山
      ctx.fillStyle = 'rgba(160,110,140,0.32)';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.78);
      ctx.quadraticCurveTo(w * 0.24, h * 0.68, w * 0.5, h * 0.76);
      ctx.quadraticCurveTo(w * 0.76, h * 0.83, w, h * 0.74);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(120,80,120,0.4)';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.86);
      ctx.quadraticCurveTo(w * 0.35, h * 0.8, w * 0.66, h * 0.87);
      ctx.quadraticCurveTo(w * 0.85, h * 0.91, w, h * 0.86);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      if (this.branchLayer) ctx.drawImage(this.branchLayer, 0, 0);

      // 花瓣:椭圆一端带缺口的花瓣形
      for (let i = 0; i < this.petals.count; i++) {
        const p = this.petals.items[i];
        const alpha = M.clamp01(p.life / 1.5) * 0.95;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        // 旋转中的"翻面"效果:横向压缩模拟三维翻转
        const flip = 0.35 + 0.65 * Math.abs(Math.sin(p.rotation * 1.3 + p.data.swayPhase));
        ctx.scale(1, flip);
        ctx.fillStyle = 'hsla(' + p.hue + ',72%,' + p.light + '%,' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        const s = p.size;
        ctx.moveTo(0, -s);
        ctx.bezierCurveTo(s * 0.9, -s * 0.7, s * 0.85, s * 0.55, 0, s);
        ctx.bezierCurveTo(-s * 0.85, s * 0.55, -s * 0.9, -s * 0.7, 0, -s);
        ctx.fill();
        ctx.restore();
      }
    }

    onPointerDown(x, y) {
      for (let i = 0; i < 26; i++) {
        this._spawnPetal(x + R.range(-30, 30), y + R.range(-30, 30), true);
      }
    }

    particleCount() {
      return this.petals ? this.petals.count : 0;
    }
  }

  PU.registerScene(new SakuraScene());
})();
