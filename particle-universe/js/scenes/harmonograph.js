/* ============================================================
 * 场景:谐振花纹 Harmonograph
 * 模拟双摆绘图仪:两组衰减正弦叠加出丽萨如式曲线,
 * 光笔沿轨迹持续描绘,画完后淡出并换一组新参数。
 * 点击立即换一幅新图。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;
  const TAU = M.TAU;

  // 经典频率比(近整数比产生稳定花形,细微失谐产生进动)
  const FREQ_RATIOS = [
    [2, 3], [3, 4], [3, 5], [4, 5], [5, 6], [2, 5], [1, 2], [5, 7],
  ];

  const DRAW_SPEED = 3.2;     // τ 推进速度
  const SUBSTEP = 0.0045;     // 采样间隔,保证曲线平滑
  const MIN_ENVELOPE = 0.045; // 振幅衰减到该比例后进入淡出

  class HarmonographScene extends PU.Scene {
    constructor() {
      super({
        id: 'harmonograph',
        name: '谐振花纹',
        nameEn: 'Harmonograph',
        icon: '纹',
        hint: '点击画面,立即绘制一幅新的谐振花纹',
      });
    }

    init(engine) {
      super.init(engine);
      this.accum = null;
      this.phase = 'draw'; // draw | fade
      this.tau = 0;
      this.penX = 0;
      this.penY = 0;
      this.penSprite = PU.Color.makeSoftDot(10, 'rgba(255,255,255,1)', 'rgba(200,220,255,0)');
      this._newParams();
      this._setupAccum();
    }

    dispose() {
      this.accum = null;
      this.actx = null;
      this.penSprite = null;
    }

    onResize() {
      this._setupAccum();
      this._restart();
    }

    _setupAccum() {
      this.accum = document.createElement('canvas');
      this.accum.width = Math.max(1, this.w);
      this.accum.height = Math.max(1, this.h);
      this.actx = this.accum.getContext('2d');
    }

    /** 随机一组谐振参数 */
    _newParams() {
      const ratio = R.pick(FREQ_RATIOS);
      const base = R.range(0.9, 1.4);
      const detune = () => R.range(-0.012, 0.012);
      this.params = {
        // x = A1·sin(f1·τ+p1)·e^(−d1·τ) + A2·sin(f2·τ+p2)·e^(−d2·τ)
        fx1: base * ratio[0] + detune(),
        fx2: base * ratio[1] + detune(),
        fy1: base * ratio[1] + detune(),
        fy2: base * ratio[0] + detune(),
        px1: R.range(0, TAU), px2: R.range(0, TAU),
        py1: R.range(0, TAU), py2: R.range(0, TAU),
        d1: R.range(0.008, 0.02),
        d2: R.range(0.008, 0.02),
        mix: R.range(0.25, 0.75),
        hueBase: R.range(0, 360),
        hueSpeed: R.range(3, 9),
      };
    }

    _restart() {
      this.phase = 'draw';
      this.tau = 0;
      if (this.actx) {
        this.actx.clearRect(0, 0, this.accum.width, this.accum.height);
      }
    }

    /** 谐振方程在 τ 处的位置 */
    _sample(tau) {
      const p = this.params;
      const cx = this.w / 2, cy = this.h / 2;
      const A = Math.min(this.w, this.h) * 0.4;
      const e1 = Math.exp(-p.d1 * tau);
      const e2 = Math.exp(-p.d2 * tau);
      const x = cx
        + A * p.mix * Math.sin(p.fx1 * tau + p.px1) * e1
        + A * (1 - p.mix) * Math.sin(p.fx2 * tau + p.px2) * e2;
      const y = cy
        + A * (1 - p.mix) * Math.sin(p.fy1 * tau + p.py1) * e1
        + A * p.mix * Math.sin(p.fy2 * tau + p.py2) * e2;
      return { x: x, y: y, envelope: Math.max(e1, e2) };
    }

    update(dt) {
      if (this.phase === 'draw') {
        // 本帧要推进的 τ 长度,按固定小步长采样连线
        const advance = dt * DRAW_SPEED;
        const steps = Math.min(Math.ceil(advance / SUBSTEP), 400);
        const g = this.actx;
        g.globalCompositeOperation = 'lighter';
        g.lineWidth = 1.1;
        g.lineCap = 'round';

        let prev = this._sample(this.tau);
        let envelope = prev.envelope;
        for (let i = 1; i <= steps; i++) {
          const tau = this.tau + (advance * i) / steps;
          const cur = this._sample(tau);
          const hue = (this.params.hueBase + tau * this.params.hueSpeed) % 360;
          g.strokeStyle = 'hsla(' + hue.toFixed(1) + ',82%,62%,0.4)';
          g.beginPath();
          g.moveTo(prev.x, prev.y);
          g.lineTo(cur.x, cur.y);
          g.stroke();
          prev = cur;
          envelope = cur.envelope;
        }
        this.tau += advance;
        this.penX = prev.x;
        this.penY = prev.y;

        if (envelope < MIN_ENVELOPE) {
          this.phase = 'fade';
          this.fadeHold = 2.2; // 完成后停留欣赏
        }
      } else {
        this.fadeHold -= dt;
        if (this.fadeHold <= 0) {
          // 逐帧擦淡累积画布
          this.actx.globalCompositeOperation = 'destination-out';
          this.actx.fillStyle = 'rgba(0,0,0,0.08)';
          this.actx.fillRect(0, 0, this.accum.width, this.accum.height);
          this.actx.globalCompositeOperation = 'lighter';
          this.fadeProgress = (this.fadeProgress || 0) + dt;
          if (this.fadeProgress > 2.4) {
            this.fadeProgress = 0;
            this._newParams();
            this._restart();
          }
        }
      }
    }

    render(ctx) {
      const w = this.w, h = this.h;

      const bg = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
      bg.addColorStop(0, '#0a0912');
      bg.addColorStop(1, '#030307');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      if (this.accum) {
        ctx.drawImage(this.accum, 0, 0);
      }

      // 光笔
      if (this.phase === 'draw') {
        const s = 14 + 5 * Math.sin(this.time * 9);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.penSprite, this.penX - s / 2, this.penY - s / 2, s, s);
        ctx.restore();
      }
    }

    onPointerDown() {
      this._newParams();
      this._restart();
    }

    particleCount() {
      return 1;
    }
  }

  PU.registerScene(new HarmonographScene());
})();
