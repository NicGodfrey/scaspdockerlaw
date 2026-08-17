/* ============================================================
 * 场景:万花筒 Kaleidoscope
 * 把噪声驱动的抽象图案镜像复制成 N 瓣对称曼陀罗。
 * 指针移动会牵引图案元素,点击切换对称瓣数与色相。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;
  const TAU = M.TAU;

  const SEGMENT_OPTIONS = [8, 10, 12, 16];

  class KaleidoscopeScene extends PU.Scene {
    constructor() {
      super({
        id: 'kaleidoscope',
        name: '万花筒',
        nameEn: 'Kaleidoscope',
        icon: '花',
        hint: '移动指针牵引图案,点击切换对称瓣数',
      });
    }

    init(engine) {
      super.init(engine);
      this.segIndex = 2; // 默认 12 瓣
      this.hueBase = R.range(0, 360);
      this.elements = [];
      this.source = null;
      this.pointerInfluence = { x: 0, y: 0 };
      // 图案元素:围绕原点运动的发光体
      for (let i = 0; i < 14; i++) {
        this.elements.push({
          orbitR: R.range(0.1, 0.95),
          orbitSpeed: R.range(-0.5, 0.5),
          phase: R.range(0, TAU),
          noiseSeed: R.range(0, 100),
          size: R.range(0.03, 0.13),
          hueOff: R.range(0, 120),
          kind: R.pick(['dot', 'ring', 'tri', 'arc']),
        });
      }
    }

    dispose() {
      this.elements = null;
      this.source = null;
    }

    onResize(w, h) {
      this.R = Math.min(w, h) * 0.62;
      const size = Math.ceil(this.R * 2);
      this.source = document.createElement('canvas');
      this.source.width = size;
      this.source.height = size;
      this.sctx = this.source.getContext('2d');
    }

    update(dt, t) {
      // 指针相对画布中心的归一化偏移,缓动跟随
      const tx = this.pointer.inside ? (this.pointer.x - this.w / 2) / this.w : 0;
      const ty = this.pointer.inside ? (this.pointer.y - this.h / 2) / this.h : 0;
      this.pointerInfluence.x = M.damp(this.pointerInfluence.x, tx, 2.4, dt);
      this.pointerInfluence.y = M.damp(this.pointerInfluence.y, ty, 2.4, dt);
    }

    /** 在源画布上绘制本帧的抽象图案 */
    _renderSource(t) {
      const g = this.sctx;
      const size = this.source.width;
      const c = size / 2;
      const Rr = this.R;
      const noise = PU.noise;
      const pin = this.pointerInfluence;

      g.clearRect(0, 0, size, size);
      g.save();
      g.translate(c, c);
      g.globalCompositeOperation = 'lighter';

      for (let i = 0; i < this.elements.length; i++) {
        const e = this.elements[i];
        // 轨道运动 + 噪声漂移 + 指针牵引
        const wob = noise.noise2D(e.noiseSeed, t * 0.24) * 0.3;
        const ang = e.phase + t * e.orbitSpeed + wob;
        const orbit = (e.orbitR + noise.noise2D(e.noiseSeed * 2, t * 0.18) * 0.16) * Rr * 0.5;
        const x = Math.cos(ang) * orbit + pin.x * Rr * 0.55;
        const y = Math.sin(ang) * orbit + pin.y * Rr * 0.55;
        const s = e.size * Rr * (0.8 + 0.3 * Math.sin(t * 1.4 + e.phase));
        const hue = (this.hueBase + e.hueOff + t * 14) % 360;
        const alpha = 0.5 + 0.3 * Math.sin(t * 0.9 + e.phase * 2);

        if (e.kind === 'dot') {
          const grad = g.createRadialGradient(x, y, 0, x, y, s);
          grad.addColorStop(0, 'hsla(' + hue + ',90%,70%,' + alpha.toFixed(3) + ')');
          grad.addColorStop(1, 'hsla(' + hue + ',90%,55%,0)');
          g.fillStyle = grad;
          g.beginPath();
          g.arc(x, y, s, 0, TAU);
          g.fill();
        } else if (e.kind === 'ring') {
          g.strokeStyle = 'hsla(' + hue + ',85%,65%,' + (alpha * 0.8).toFixed(3) + ')';
          g.lineWidth = s * 0.16 + 1;
          g.beginPath();
          g.arc(x, y, s * 0.8, 0, TAU);
          g.stroke();
        } else if (e.kind === 'tri') {
          g.fillStyle = 'hsla(' + hue + ',80%,62%,' + (alpha * 0.55).toFixed(3) + ')';
          g.save();
          g.translate(x, y);
          g.rotate(t * e.orbitSpeed * 3 + e.phase);
          g.beginPath();
          g.moveTo(0, -s * 0.9);
          g.lineTo(s * 0.78, s * 0.45);
          g.lineTo(-s * 0.78, s * 0.45);
          g.closePath();
          g.fill();
          g.restore();
        } else {
          g.strokeStyle = 'hsla(' + hue + ',88%,68%,' + (alpha * 0.85).toFixed(3) + ')';
          g.lineWidth = 2.2;
          g.beginPath();
          g.arc(x, y, s * 1.3, e.phase + t * 0.8, e.phase + t * 0.8 + Math.PI * 1.1);
          g.stroke();
        }
      }

      // 中心一粒亮芯
      const coreGrad = g.createRadialGradient(0, 0, 0, 0, 0, Rr * 0.1);
      coreGrad.addColorStop(0, 'hsla(' + ((this.hueBase + t * 14) % 360) + ',90%,80%,0.5)');
      coreGrad.addColorStop(1, 'hsla(' + ((this.hueBase + t * 14) % 360) + ',90%,70%,0)');
      g.fillStyle = coreGrad;
      g.beginPath();
      g.arc(0, 0, Rr * 0.1, 0, TAU);
      g.fill();

      g.restore();
    }

    render(ctx) {
      const w = this.w, h = this.h;
      const t = this.time;
      const segments = SEGMENT_OPTIONS[this.segIndex];
      const segAngle = TAU / segments;
      const cx = w / 2, cy = h / 2;
      const Rr = this.R;
      const half = this.source.width / 2;

      this._renderSource(t);

      // 底色:深色径向渐变
      const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.72);
      bg.addColorStop(0, '#0c0916');
      bg.addColorStop(1, '#040308');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const globalRot = t * 0.06;

      // 逐瓣镜像拼合
      for (let i = 0; i < segments; i++) {
        ctx.save();
        ctx.translate(cx, cy);
        if (i % 2 === 0) {
          ctx.rotate(globalRot + i * segAngle);
        } else {
          ctx.rotate(globalRot + (i + 1) * segAngle);
          ctx.scale(1, -1);
        }
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, Rr, -0.004, segAngle + 0.004);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(this.source, -half, -half);
        ctx.restore();
      }

      // 外缘柔和暗角,收拢构图
      const vig = ctx.createRadialGradient(cx, cy, Rr * 0.7, cx, cy, Rr * 1.05);
      vig.addColorStop(0, 'rgba(4,3,8,0)');
      vig.addColorStop(1, 'rgba(4,3,8,0.9)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // 细环装饰
      ctx.strokeStyle = 'hsla(' + ((this.hueBase + t * 14) % 360) + ',60%,60%,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, Rr * 0.99, 0, TAU);
      ctx.stroke();
    }

    onPointerDown() {
      this.segIndex = (this.segIndex + 1) % SEGMENT_OPTIONS.length;
      this.hueBase = (this.hueBase + R.range(60, 160)) % 360;
    }

    particleCount() {
      return this.elements ? this.elements.length : 0;
    }
  }

  PU.registerScene(new KaleidoscopeScene());
})();
