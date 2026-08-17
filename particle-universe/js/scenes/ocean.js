/* ============================================================
 * 场景:月夜海浪 Moonlit Waves
 * 多层噪声波浪在月光下起伏,一叶小舟随浪摇晃,
 * 月光在水面拉出闪烁的光路。点击水面荡开涟漪。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;
  const TAU = M.TAU;

  // 从远到近的波浪层
  const WAVE_LAYERS = [
    { off: 0.005, amp: 6, freq: 0.011, speed: 0.55, color: '#274d80', seed: 3.1 },
    { off: 0.06, amp: 11, freq: 0.008, speed: 0.75, color: '#1c3a66', seed: 7.7 },
    { off: 0.14, amp: 17, freq: 0.006, speed: 1.0, color: '#122a4d', seed: 12.9 },
    { off: 0.24, amp: 24, freq: 0.005, speed: 1.3, color: '#0b1d38', seed: 21.4 },
    { off: 0.37, amp: 30, freq: 0.004, speed: 1.65, color: '#061224', seed: 33.8 },
  ];

  class OceanScene extends PU.Scene {
    constructor() {
      super({
        id: 'ocean',
        name: '月夜海浪',
        nameEn: 'Moonlit Waves',
        icon: '海',
        hint: '点击水面,荡开一圈涟漪',
      });
    }

    init(engine) {
      super.init(engine);
      this.starField = new PU.StarField(this.budget(180), { maxYRatio: 0.5, twinkle: 0.6 });
      this.foam = new PU.ParticlePool(this.budget(160));
      this.ripples = [];
      this.foamTimer = 0;
      this.moonSprite = PU.Color.makeGlowSprite(110, [
        [0, 'rgba(255,250,230,1)'],
        [0.22, 'rgba(255,248,225,1)'],
        [0.3, 'rgba(240,235,210,0.35)'],
        [1, 'rgba(230,225,200,0)'],
      ]);
    }

    dispose() {
      this.starField = null;
      this.foam = null;
      this.ripples = null;
      this.moonSprite = null;
    }

    onResize(w, h) {
      this.starField.resize(w, h);
      this.horizon = h * 0.52;
      this.moonX = w * 0.72;
      this.moonY = h * 0.2;
    }

    /** 某一层波浪在 x 处的水面高度 */
    _waveY(layerIdx, x, t) {
      const L = WAVE_LAYERS[layerIdx];
      const baseY = this.horizon + this.h * L.off;
      const n = PU.noise.noise2D(x * L.freq + t * L.speed * 0.5 + L.seed * 10, L.seed + t * L.speed * 0.22);
      const n2 = PU.noise.noise2D(x * L.freq * 2.7 + L.seed * 20, t * L.speed * 0.4 + L.seed);
      return baseY + n * L.amp + n2 * L.amp * 0.4;
    }

    update(dt, t) {
      // 前两层浪尖生成浪花泡沫
      this.foamTimer += dt;
      const interval = 0.05;
      while (this.foamTimer > interval) {
        this.foamTimer -= interval;
        const layerIdx = R.int(3, 4);
        const x = R.range(0, this.w);
        const p = this.foam.spawn();
        p.x = x;
        p.y = 0; // 渲染时按当前浪面计算
        p.vx = R.range(-12, 12);
        p.maxLife = p.life = R.range(0.8, 2);
        p.size = R.range(0.7, 1.8);
        p.data = { layer: layerIdx, seaX: x };
      }

      this.foam.update(dt, (p, step) => {
        p.data.seaX += p.vx * step;
        p.life -= step;
      });

      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.r += rp.speed * dt;
        rp.alpha -= dt * 0.55;
        if (rp.alpha <= 0) this.ripples.splice(i, 1);
      }
    }

    render(ctx) {
      const w = this.w, h = this.h;
      const t = this.time;
      const horizon = this.horizon;

      // 夜空
      const sky = ctx.createLinearGradient(0, 0, 0, horizon);
      sky.addColorStop(0, '#040718');
      sky.addColorStop(0.7, '#0a1230');
      sky.addColorStop(1, '#16264a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, horizon + 2);

      this.starField.render(ctx, t);

      // 月亮
      const moonR = Math.min(w, h) * 0.16;
      ctx.drawImage(this.moonSprite, this.moonX - moonR, this.moonY - moonR, moonR * 2, moonR * 2);

      // 波浪层(从远到近)
      for (let li = 0; li < WAVE_LAYERS.length; li++) {
        const L = WAVE_LAYERS[li];
        ctx.beginPath();
        ctx.moveTo(-4, h);
        for (let x = -4; x <= w + 4; x += 6) {
          ctx.lineTo(x, this._waveY(li, x, t));
        }
        ctx.lineTo(w + 4, h);
        ctx.closePath();
        ctx.fillStyle = L.color;
        ctx.fill();

        // 浪脊高光
        ctx.beginPath();
        for (let x = -4; x <= w + 4; x += 6) {
          const y = this._waveY(li, x, t);
          if (x === -4) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(150,200,240,' + (0.16 - li * 0.02).toFixed(3) + ')';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // 小舟随第二层浪摇晃
        if (li === 1) this._renderBoat(ctx, t);
      }

      // 月光水路:闪烁的横向短光斑
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glintCount = 34;
      for (let i = 0; i < glintCount; i++) {
        const frac = i / glintCount;
        const y = horizon + 6 + frac * (h - horizon - 20);
        const spread = 12 + frac * w * 0.06;
        const jitter = PU.noise.noise2D(i * 3.7, t * 1.6) * spread;
        const gw = (6 + frac * 26) * (0.6 + 0.4 * Math.sin(t * 3 + i * 1.7));
        const alpha = 0.16 * (1 - frac * 0.55) * (0.5 + 0.5 * PU.noise.noise2D(i * 9.1, t * 2.2));
        if (alpha <= 0.01 || gw <= 0) continue;
        ctx.fillStyle = 'rgba(255,240,200,' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.ellipse(this.moonX + jitter, y, Math.abs(gw), 1.4 + frac * 1.6, 0, 0, TAU);
        ctx.fill();
      }

      // 泡沫
      this.foam.each((p) => {
        const y = this._waveY(p.data.layer, p.data.seaX, t) - 1.5;
        ctx.globalAlpha = (1 - p.progress) * 0.7;
        ctx.fillStyle = '#cfe4f2';
        ctx.beginPath();
        ctx.arc(p.data.seaX, y, p.size, 0, TAU);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      ctx.restore();

      // 涟漪(透视压扁的圆环)
      for (let i = 0; i < this.ripples.length; i++) {
        const rp = this.ripples[i];
        ctx.strokeStyle = 'rgba(190,225,250,' + rp.alpha.toFixed(3) + ')';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.26, 0, 0, TAU);
        ctx.stroke();
      }
    }

    /** 一叶剪影小舟:船体、桅杆、帆与一点灯火 */
    _renderBoat(ctx, t) {
      const bx = this.w * 0.28 + Math.sin(t * 0.06) * this.w * 0.02;
      const y0 = this._waveY(1, bx - 14, t);
      const y1 = this._waveY(1, bx + 14, t);
      const by = (y0 + y1) / 2 - 2;
      const tilt = Math.atan2(y1 - y0, 28);
      const s = M.clamp(Math.min(this.w, this.h) / 720, 0.75, 1.3);

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(tilt);
      ctx.scale(s, s);

      ctx.fillStyle = '#050b16';
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.quadraticCurveTo(0, 12, 26, 0);
      ctx.lineTo(20, -4);
      ctx.lineTo(-20, -4);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#050b16';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(0, -34);
      ctx.stroke();

      ctx.fillStyle = '#081020';
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(16, -8);
      ctx.lineTo(0, -8);
      ctx.closePath();
      ctx.fill();

      // 船头灯火
      const flick = 0.7 + 0.3 * Math.sin(t * 6.3);
      ctx.fillStyle = 'rgba(255,190,90,' + (0.85 * flick).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(-22, -6, 1.8, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    onPointerDown(x, y) {
      const py = Math.max(y, this.horizon + 10);
      for (let i = 0; i < 3; i++) {
        this.ripples.push({
          x: x,
          y: py,
          r: 4 + i * 10,
          speed: 60 - i * 12,
          alpha: 0.65 - i * 0.15,
        });
      }
    }

    particleCount() {
      return this.foam ? this.foam.count : 0;
    }
  }

  PU.registerScene(new OceanScene());
})();
