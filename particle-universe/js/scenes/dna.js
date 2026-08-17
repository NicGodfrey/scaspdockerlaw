/* ============================================================
 * 场景:双螺旋 DNA Helix
 * 伪三维旋转的 DNA 双链:近大远小、近亮远暗,
 * 碱基横档连接两条链。拖动可改变旋转方向与速度。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;
  const TAU = M.TAU;

  const RUNGS = 30;

  class DnaScene extends PU.Scene {
    constructor() {
      super({
        id: 'dna',
        name: '双螺旋',
        nameEn: 'DNA Helix',
        icon: '螺',
        hint: '左右拖动,改变螺旋的旋转方向与速度',
      });
    }

    init(engine) {
      super.init(engine);
      this.rotSpeed = 1.1;
      this.targetRotSpeed = 1.1;
      this.rotation = 0;
      this.dragLastX = null;
      this.motes = [];
      this.starField = new PU.StarField(this.budget(140), { twinkle: 0.5 });
      this.spriteA = PU.Color.makeSoftDot(14, 'rgba(140,235,255,1)', 'rgba(30,140,220,0)');
      this.spriteB = PU.Color.makeSoftDot(14, 'rgba(255,150,235,1)', 'rgba(200,40,160,0)');
      // 漂浮微尘
      const n = this.budget(60);
      for (let i = 0; i < n; i++) {
        this.motes.push({
          x: R.range(0, this.w),
          y: R.range(0, this.h),
          vx: R.range(-6, 6),
          vy: R.range(-10, -3),
          r: R.range(0.6, 1.8),
          alpha: R.range(0.08, 0.3),
          hue: R.pick([190, 310]),
        });
      }
    }

    dispose() {
      this.motes = null;
      this.starField = null;
      this.spriteA = null;
      this.spriteB = null;
    }

    onResize(w, h) {
      this.starField.resize(w, h);
    }

    update(dt, t) {
      // 无拖动时缓慢回到默认转速
      if (!this.pointer.down) {
        this.targetRotSpeed = M.damp(this.targetRotSpeed, 1.1, 0.3, dt);
      }
      this.rotSpeed = M.damp(this.rotSpeed, this.targetRotSpeed, 3, dt);
      this.rotation += this.rotSpeed * dt;

      for (let i = 0; i < this.motes.length; i++) {
        const mo = this.motes[i];
        mo.x += mo.vx * dt;
        mo.y += mo.vy * dt;
        if (mo.y < -6) { mo.y = this.h + 6; mo.x = R.range(0, this.w); }
        if (mo.x < -6) mo.x = this.w + 6;
        if (mo.x > this.w + 6) mo.x = -6;
      }
    }

    render(ctx) {
      const w = this.w, h = this.h;
      const t = this.time;

      // 深海蓝紫背景
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#060818');
      bg.addColorStop(0.5, '#0c0a24');
      bg.addColorStop(1, '#050416');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      this.starField.render(ctx, t, 0.5);

      // 微尘
      for (let i = 0; i < this.motes.length; i++) {
        const mo = this.motes[i];
        ctx.fillStyle = 'hsla(' + mo.hue + ',70%,75%,' + mo.alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(mo.x, mo.y, mo.r, 0, TAU);
        ctx.fill();
      }

      const cx = w / 2;
      const span = h * 0.78;
      const top = (h - span) / 2;
      const spacing = span / (RUNGS - 1);
      const radius = Math.min(w * 0.22, 170);
      const bob = Math.sin(t * 0.5) * 8;

      // 计算所有节点(伪三维)
      const nodes = [];
      for (let i = 0; i < RUNGS; i++) {
        const y = top + i * spacing + bob * Math.sin(i * 0.24 + t * 0.6) * 0.3;
        const phase = this.rotation + i * 0.46;
        const tiltX = Math.sin(i * 0.11 + t * 0.35) * w * 0.02;

        const xA = cx + Math.sin(phase) * radius + tiltX;
        const zA = Math.cos(phase);
        const xB = cx + Math.sin(phase + Math.PI) * radius + tiltX;
        const zB = Math.cos(phase + Math.PI);
        nodes.push({ y: y, xA: xA, zA: zA, xB: xB, zB: zB, idx: i });
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 背面节点 → 横档 → 正面节点,近似深度排序
      this._renderNodes(ctx, nodes, false);
      this._renderRungs(ctx, nodes);
      this._renderStrands(ctx, nodes);
      this._renderNodes(ctx, nodes, true);

      ctx.restore();
    }

    /** 相邻节点连成的主链曲线 */
    _renderStrands(ctx, nodes) {
      for (let strand = 0; strand < 2; strand++) {
        ctx.beginPath();
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const x = strand === 0 ? n.xA : n.xB;
          if (i === 0) ctx.moveTo(x, n.y);
          else ctx.lineTo(x, n.y);
        }
        ctx.strokeStyle = strand === 0
          ? 'rgba(90,200,240,0.28)'
          : 'rgba(240,110,220,0.28)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }

    /** 碱基横档:亮度随两端平均深度变化 */
    _renderRungs(ctx, nodes) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const depth = (n.zA + 1) / 2; // 用 A 端深度即可(B 端相反)
        const alpha = 0.1 + 0.32 * Math.abs(Math.sin((depth - 0.5) * Math.PI));
        const grad = ctx.createLinearGradient(n.xA, n.y, n.xB, n.y);
        grad.addColorStop(0, 'rgba(120,220,250,' + alpha.toFixed(3) + ')');
        grad.addColorStop(0.5, 'rgba(200,190,255,' + (alpha * 0.66).toFixed(3) + ')');
        grad.addColorStop(1, 'rgba(250,140,235,' + alpha.toFixed(3) + ')');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(n.xA, n.y);
        ctx.lineTo(n.xB, n.y);
        ctx.stroke();
      }
    }

    /**
     * 链上的发光节点。
     * @param {boolean} front true 只画前半周(z>0),false 只画后半周
     */
    _renderNodes(ctx, nodes, front) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        this._renderNode(ctx, n.xA, n.y, n.zA, this.spriteA, front);
        this._renderNode(ctx, n.xB, n.y, n.zB, this.spriteB, front);
      }
    }

    _renderNode(ctx, x, y, z, sprite, front) {
      if (front ? z < 0 : z >= 0) return;
      const scale = M.map(z, -1, 1, 0.5, 1.3);
      const alpha = M.map(z, -1, 1, 0.3, 1);
      const s = 13 * scale;
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, x - s / 2, y - s / 2, s, s);
      ctx.globalAlpha = 1;
    }

    onPointerMove(x) {
      if (this.pointer.down && this.dragLastX !== null) {
        const dx = x - this.dragLastX;
        this.targetRotSpeed = M.clamp(this.targetRotSpeed + dx * 0.045, -6, 6);
      }
      this.dragLastX = x;
    }

    onPointerUp() {
      this.dragLastX = null;
    }

    particleCount() {
      return RUNGS * 2 + (this.motes ? this.motes.length : 0);
    }
  }

  PU.registerScene(new DnaScene());
})();
