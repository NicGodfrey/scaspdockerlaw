/* ============================================================
 * 场景:星系漩涡 Spiral Galaxy
 * 三旋臂椭圆星系,恒星按半径差速旋转;
 * 按住指针可产生引力扰动,松开后星流缓慢回位。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;
  const TAU = M.TAU;

  const ARM_COUNT = 3;
  const TILT_Y = 0.62;        // 纵向压扁比例,营造倾斜视角
  const ROT_SPEED = 26;       // 差速旋转强度
  const GRAVITY_STRENGTH = 90000;
  const SPRING_RETURN = 1.6;  // 扰动回位速度
  const OFFSET_DAMP = 2.2;

  class GalaxyScene extends PU.Scene {
    constructor() {
      super({
        id: 'galaxy',
        name: '星系漩涡',
        nameEn: 'Spiral Galaxy',
        icon: '星',
        hint: '按住鼠标或手指,扭曲星流',
      });
    }

    init(engine) {
      super.init(engine);
      this.stars = [];
      this.sprites = {
        warm: PU.Color.makeSoftDot(16, 'rgba(255,240,214,1)', 'rgba(255,190,120,0)'),
        white: PU.Color.makeSoftDot(16, 'rgba(255,255,255,1)', 'rgba(200,220,255,0)'),
        blue: PU.Color.makeSoftDot(16, 'rgba(210,230,255,1)', 'rgba(120,160,255,0)'),
        violet: PU.Color.makeSoftDot(16, 'rgba(230,210,255,1)', 'rgba(160,110,255,0)'),
        core: PU.Color.makeGlowSprite(160, [
          [0, 'rgba(255,244,220,0.9)'],
          [0.25, 'rgba(255,214,150,0.5)'],
          [0.6, 'rgba(255,170,110,0.16)'],
          [1, 'rgba(255,150,90,0)'],
        ]),
      };
      this._buildStars();
    }

    dispose() {
      this.stars = null;
      this.sprites = null;
    }

    onResize() {
      if (this.stars) this._buildStars();
    }

    _buildStars() {
      const count = this.budget(1500);
      const maxR = Math.min(this.w, this.h) * 0.52;
      this.maxR = maxR;
      this.stars.length = 0;

      for (let i = 0; i < count; i++) {
        // sqrt 分布让中心更密集
        const radius = Math.sqrt(Math.random()) * maxR;
        const arm = R.int(0, ARM_COUNT - 1);
        // 对数螺旋臂:半径越大角度越拧
        const armAngle = (arm / ARM_COUNT) * TAU + radius * 0.0135;
        // 距臂中心的散布,外围更松散
        const scatter = R.gaussian(0, 0.16 + (radius / maxR) * 0.22);

        const rNorm = radius / maxR;
        let sprite;
        if (rNorm < 0.18) sprite = 'warm';
        else if (rNorm < 0.45) sprite = R.chance(0.5) ? 'white' : 'warm';
        else if (rNorm < 0.75) sprite = R.chance(0.6) ? 'blue' : 'white';
        else sprite = R.chance(0.55) ? 'violet' : 'blue';

        this.stars.push({
          radius: radius,
          theta0: armAngle + scatter,
          omega: ROT_SPEED / (radius + 55),
          size: R.range(1.2, 3.4) * (R.chance(0.06) ? 2.2 : 1),
          sprite: sprite,
          baseAlpha: R.range(0.35, 0.95),
          twPhase: Math.random() * TAU,
          twSpeed: R.range(0.6, 2.4),
          // 引力扰动偏移量与速度
          ox: 0, oy: 0, ovx: 0, ovy: 0,
          px: 0, py: 0,
        });
      }
    }

    update(dt, t) {
      const cx = this.w / 2, cy = this.h / 2;
      const pt = this.pointer;
      const pulling = pt.down && pt.inside;

      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const theta = s.theta0 + s.omega * t;
        const bx = cx + Math.cos(theta) * s.radius;
        const by = cy + Math.sin(theta) * s.radius * TILT_Y;

        if (pulling) {
          const dx = pt.x - (bx + s.ox);
          const dy = pt.y - (by + s.oy);
          const d2 = dx * dx + dy * dy + 2400;
          const f = GRAVITY_STRENGTH / d2;
          const inv = 1 / Math.sqrt(d2);
          s.ovx += dx * inv * f * dt;
          s.ovy += dy * inv * f * dt;
        }
        // 弹簧回位 + 阻尼
        s.ovx += -s.ox * SPRING_RETURN * dt;
        s.ovy += -s.oy * SPRING_RETURN * dt;
        const damp = Math.exp(-OFFSET_DAMP * dt);
        s.ovx *= damp;
        s.ovy *= damp;
        s.ox += s.ovx * dt * 60;
        s.oy += s.ovy * dt * 60;

        s.px = bx + s.ox;
        s.py = by + s.oy;
      }
    }

    render(ctx) {
      const w = this.w, h = this.h;
      const cx = w / 2, cy = h / 2;

      // 深空背景:中心略亮的径向渐变
      const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
      bg.addColorStop(0, '#0a0a1c');
      bg.addColorStop(0.55, '#060614');
      bg.addColorStop(1, '#02020a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 银核光晕,缓慢呼吸
      const pulse = 0.85 + 0.15 * Math.sin(this.time * 0.7);
      const coreR = this.maxR * 0.55 * pulse;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(this.sprites.core, cx - coreR, cy - coreR * TILT_Y, coreR * 2, coreR * 2 * TILT_Y);

      // 恒星
      const t = this.time;
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const tw = 0.72 + 0.28 * Math.sin(t * s.twSpeed + s.twPhase);
        ctx.globalAlpha = s.baseAlpha * tw;
        const size = s.size * 4;
        ctx.drawImage(this.sprites[s.sprite], s.px - size / 2, s.py - size / 2, size, size);
      }
      ctx.restore();
    }

    particleCount() {
      return this.stars ? this.stars.length : 0;
    }
  }

  PU.registerScene(new GalaxyScene());
})();
