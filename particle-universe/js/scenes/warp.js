/* ============================================================
 * 场景:曲速穿梭 Warp Drive
 * 经典星际穿越效果:恒星以透视投影从中心涌出,
 * 拖出运动模糊光轨。按住指针进入超光速并伴随桶滚。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;

  const NEAR_Z = 0.03;

  class WarpScene extends PU.Scene {
    constructor() {
      super({
        id: 'warp',
        name: '曲速穿梭',
        nameEn: 'Warp Drive',
        icon: '速',
        hint: '按住鼠标或手指,进入超光速',
      });
    }

    init(engine) {
      super.init(engine);
      this.starCount = this.budget(720);
      this.stars = [];
      this.speed = 0.3;
      this.roll = 0;
      this.hueBase = R.range(0, 360);
      this.coreGlow = PU.Color.makeGlowSprite(140, [
        [0, 'rgba(150,180,255,0.28)'],
        [0.5, 'rgba(120,140,255,0.1)'],
        [1, 'rgba(100,120,255,0)'],
      ]);
      for (let i = 0; i < this.starCount; i++) {
        this.stars.push(this._makeStar(true));
      }
      this.firstFrame = true;
    }

    dispose() {
      this.stars = null;
      this.coreGlow = null;
    }

    _makeStar(anyDepth) {
      return {
        x: R.range(-1, 1),
        y: R.range(-1, 1),
        z: anyDepth ? R.range(NEAR_Z + 0.02, 1) : R.range(0.85, 1),
        hueOff: R.range(-40, 40),
        prevZ: 0,
      };
    }

    update(dt, t) {
      // 常态速度带脉动,按住时加速冲刺
      const cruise = 0.3 + 0.1 * Math.sin(t * 0.45);
      const target = this.pointer.down ? 1.35 : cruise;
      this.speed = M.damp(this.speed, target, 2.6, dt);

      // 桶滚:速度越快滚转越明显
      this.roll += dt * M.map(this.speed, 0.2, 1.4, 0.02, 0.3);

      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        s.prevZ = s.z;
        s.z -= this.speed * dt;
        if (s.z <= NEAR_Z) {
          const fresh = this._makeStar(false);
          s.x = fresh.x; s.y = fresh.y;
          s.z = fresh.z; s.prevZ = fresh.z;
          s.hueOff = fresh.hueOff;
        }
      }
    }

    render(ctx) {
      const w = this.w, h = this.h;
      const cx = w / 2, cy = h / 2;
      const focal = Math.min(w, h) * 0.5;

      // 半透明覆盖保留残影;首帧铺满不透明底
      if (this.firstFrame) {
        ctx.fillStyle = '#000004';
        ctx.fillRect(0, 0, w, h);
        this.firstFrame = false;
      } else {
        ctx.fillStyle = 'rgba(0,0,4,' + M.mapClamp(this.speed, 0.2, 1.4, 0.5, 0.24).toFixed(3) + ')';
        ctx.fillRect(0, 0, w, h);
      }

      const cosR = Math.cos(this.roll), sinR = Math.sin(this.roll);
      const hue = (this.hueBase + this.time * 10) % 360;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        // 桶滚旋转后透视投影
        const rx = s.x * cosR - s.y * sinR;
        const ry = s.x * sinR + s.y * cosR;

        const px = cx + (rx / s.z) * focal;
        const py = cy + (ry / s.z) * focal;
        const qx = cx + (rx / s.prevZ) * focal;
        const qy = cy + (ry / s.prevZ) * focal;

        if ((px < -60 && qx < -60) || (px > w + 60 && qx > w + 60)) continue;
        if ((py < -60 && qy < -60) || (py > h + 60 && qy > h + 60)) continue;

        const depth = 1 - s.z; // 越近越亮越粗
        const alpha = M.clamp01(depth * 1.25) * 0.9;
        if (alpha < 0.03) continue;

        ctx.strokeStyle = 'hsla(' + ((hue + s.hueOff + 360) % 360) + ',42%,' +
          (62 + depth * 26).toFixed(1) + '%,' + alpha.toFixed(3) + ')';
        ctx.lineWidth = 0.4 + depth * 2.4;
        ctx.beginPath();
        ctx.moveTo(qx, qy);
        ctx.lineTo(px, py);
        ctx.stroke();
      }

      // 冲刺时中心亮起引擎光
      const boost = M.mapClamp(this.speed, 0.5, 1.4, 0, 1);
      if (boost > 0.01) {
        ctx.globalAlpha = boost;
        const gr = focal * 0.9;
        ctx.drawImage(this.coreGlow, cx - gr, cy - gr, gr * 2, gr * 2);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    particleCount() {
      return this.stars ? this.stars.length : 0;
    }
  }

  PU.registerScene(new WarpScene());
})();
