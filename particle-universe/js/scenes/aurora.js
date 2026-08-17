/* ============================================================
 * 场景:极光之夜 Aurora Night
 * 三层噪声驱动的光幕在雪原山脊上方流动,
 * 光带亮度随时间与横向位置闪变。移动指针可轻推光幕。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;

  const STRIP_W = 5; // 光幕横向切片宽度(像素)

  // 每层光幕的颜色与运动参数
  const LAYERS = [
    { seed: 11.7, tint: [140, 255, 170], bright: [210, 255, 230], speed: 0.055, drift: 14, alpha: 0.5 },
    { seed: 47.3, tint: [80, 220, 200], bright: [180, 255, 240], speed: 0.075, drift: -20, alpha: 0.38 },
    { seed: 83.1, tint: [180, 130, 255], bright: [230, 200, 255], speed: 0.04, drift: 8, alpha: 0.3 },
  ];

  class AuroraScene extends PU.Scene {
    constructor() {
      super({
        id: 'aurora',
        name: '极光之夜',
        nameEn: 'Aurora Night',
        icon: '光',
        hint: '左右移动指针,轻推极光帷幕',
      });
    }

    init(engine) {
      super.init(engine);
      this.starField = new PU.StarField(this.budget(260), { twinkle: 0.7, maxYRatio: 0.85 });
      this.bandSprites = LAYERS.map((layer) => this._makeBandSprite(layer));
      this.mountains = null;
      this.parallax = 0;
    }

    dispose() {
      this.starField = null;
      this.bandSprites = null;
      this.mountains = null;
    }

    onResize(w, h) {
      this.starField.resize(w, h);
      this._buildMountains(w, h);
    }

    /**
     * 预渲染一条竖直光幕切片:
     * 上端渐隐,下缘最亮(极光的典型形态)。
     */
    _makeBandSprite(layer) {
      const cv = document.createElement('canvas');
      cv.width = 8;
      cv.height = 256;
      const g = cv.getContext('2d');
      const t = layer.tint, b = layer.bright;
      const grad = g.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, 'rgba(' + t[0] + ',' + t[1] + ',' + t[2] + ',0)');
      grad.addColorStop(0.55, 'rgba(' + t[0] + ',' + t[1] + ',' + t[2] + ',0.35)');
      grad.addColorStop(0.82, 'rgba(' + t[0] + ',' + t[1] + ',' + t[2] + ',0.6)');
      grad.addColorStop(0.93, 'rgba(' + b[0] + ',' + b[1] + ',' + b[2] + ',0.85)');
      grad.addColorStop(1, 'rgba(' + b[0] + ',' + b[1] + ',' + b[2] + ',0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 8, 256);
      return cv;
    }

    /** 两层雪山剪影(可复现的固定形状) */
    _buildMountains(w, h) {
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, w);
      cv.height = Math.max(1, h);
      const g = cv.getContext('2d');
      const ridges = [
        { seed: 5, base: 0.82, amp: 0.1, color: '#0a1220', snow: 'rgba(190,215,235,0.14)' },
        { seed: 9, base: 0.9, amp: 0.07, color: '#050a14', snow: 'rgba(190,215,235,0.1)' },
      ];
      for (let ri = 0; ri < ridges.length; ri++) {
        const rd = ridges[ri];
        const noise = new PU.SimplexNoise(R.seeded(rd.seed * 1000 + 7));
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= w; x += 4) {
          const n = PU.fbm2(noise, x * 0.0022, rd.seed, 4);
          const y = h * rd.base - Math.abs(n) * h * rd.amp * 2.4;
          g.lineTo(x, y);
        }
        g.lineTo(w, h);
        g.closePath();
        g.fillStyle = rd.color;
        g.fill();

        // 山脊雪线高光
        g.beginPath();
        for (let x = 0; x <= w; x += 4) {
          const n = PU.fbm2(noise, x * 0.0022, rd.seed, 4);
          const y = h * rd.base - Math.abs(n) * h * rd.amp * 2.4;
          if (x === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.strokeStyle = rd.snow;
        g.lineWidth = 2;
        g.stroke();
      }
      this.mountains = cv;
    }

    update(dt, t) {
      // 指针横向位置产生轻微视差推移
      const target = this.pointer.inside
        ? (this.pointer.x - this.w / 2) * 0.06
        : 0;
      this.parallax = M.damp(this.parallax, target, 2.2, dt);
    }

    render(ctx) {
      const w = this.w, h = this.h;
      const t = this.time;
      const noise = PU.noise;

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#01030c');
      bg.addColorStop(0.6, '#041020');
      bg.addColorStop(1, '#071627');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      this.starField.render(ctx, t, 0.9);

      // 光幕:逐切片采样噪声,决定中心高度、幕高与亮度
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let li = 0; li < LAYERS.length; li++) {
        const layer = LAYERS[li];
        const sprite = this.bandSprites[li];
        const px = this.parallax * (li + 1);

        for (let x = -STRIP_W; x <= w + STRIP_W; x += STRIP_W) {
          const nx = (x + px + t * layer.drift) * 0.0016 + layer.seed;
          const center = h * 0.34
            + PU.fbm2(noise, nx, layer.seed + t * layer.speed, 3) * h * 0.2;
          const bandH = h * 0.3 * (0.75 + 0.45 * noise.noise2D(nx * 2.1, layer.seed * 3 + t * 0.09));
          // 横向亮度闪变(极光的"帘幕摆动")
          const shimmer = 0.55 + 0.45 * noise.noise2D(x * 0.006 + layer.seed * 9, t * 0.55);
          const alpha = layer.alpha * M.clamp01(shimmer);
          if (alpha < 0.02) continue;
          ctx.globalAlpha = alpha;
          ctx.drawImage(sprite, x, center - bandH, STRIP_W + 1.5, bandH);
        }
      }
      ctx.restore();

      // 雪原地面微光
      const ground = ctx.createLinearGradient(0, h * 0.78, 0, h);
      ground.addColorStop(0, 'rgba(120,200,180,0)');
      ground.addColorStop(1, 'rgba(120,200,180,0.07)');
      ctx.fillStyle = ground;
      ctx.fillRect(0, h * 0.78, w, h * 0.22);

      if (this.mountains) ctx.drawImage(this.mountains, 0, 0);
    }

    particleCount() {
      return this.starField ? this.starField.stars.length : 0;
    }
  }

  PU.registerScene(new AuroraScene());
})();
