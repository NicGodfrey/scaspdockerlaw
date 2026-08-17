/* ============================================================
 * 共享星空背景:多个夜景场景复用。
 * 支持闪烁、色温差异与视差层级。
 * ============================================================ */
(function () {
  'use strict';

  const R = PU.Random;
  const TAU = PU.Math.TAU;

  class StarField {
    /**
     * @param {number} count 星星数量
     * @param {object=} opts
     *   minR/maxR   星星半径范围
     *   maxYRatio   星星分布的纵向范围(0~1,相对画布高)
     *   twinkle     闪烁强度 0~1
     *   colorful    是否带轻微色温差异
     */
    constructor(count, opts) {
      this.count = count;
      this.opts = Object.assign({
        minR: 0.4,
        maxR: 1.6,
        maxYRatio: 1,
        twinkle: 0.6,
        colorful: true,
      }, opts || {});
      this.stars = [];
      this.w = 0;
      this.h = 0;
    }

    /** 依据画布尺寸(重新)生成星星 */
    resize(w, h) {
      this.w = w;
      this.h = h;
      const o = this.opts;
      this.stars.length = 0;
      for (let i = 0; i < this.count; i++) {
        // 少量暖色/冷色星,大部分接近白色
        let hue = 210, sat = 0;
        if (o.colorful) {
          const roll = Math.random();
          if (roll < 0.12) { hue = R.range(20, 45); sat = R.range(40, 70); }        // 橙红巨星
          else if (roll < 0.3) { hue = R.range(200, 230); sat = R.range(30, 60); }  // 蓝白星
          else sat = R.range(0, 12);
        }
        this.stars.push({
          x: Math.random() * w,
          y: Math.random() * h * o.maxYRatio,
          r: R.range(o.minR, o.maxR),
          baseAlpha: R.range(0.35, 0.95),
          phase: Math.random() * TAU,
          speed: R.range(0.4, 2.2),
          hue: hue,
          sat: sat,
        });
      }
    }

    /**
     * 渲染。twinkle 通过正弦相位调制透明度。
     * @param {number} t 全局时间(秒)
     * @param {number=} alphaScale 整体透明度缩放
     */
    render(ctx, t, alphaScale) {
      const scale = alphaScale === undefined ? 1 : alphaScale;
      const tw = this.opts.twinkle;
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const flicker = 1 - tw * 0.5 * (1 + Math.sin(t * s.speed + s.phase)) * 0.7;
        const a = s.baseAlpha * flicker * scale;
        if (a <= 0.02) continue;
        ctx.fillStyle = 'hsla(' + s.hue + ',' + s.sat + '%,88%,' + a.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, TAU);
        ctx.fill();
      }
    }
  }

  PU.StarField = StarField;
})();
