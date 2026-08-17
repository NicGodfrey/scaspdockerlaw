/* ============================================================
 * 场景:熔岩灯 Lava Lamp
 * 逐像素计算的元球(Metaballs)标量场:
 * 在低分辨率网格上求场强,经调色板查找表着色后放大绘制,
 * 得到经典熔岩灯的黏连流体效果。指针可牵引其中一颗熔岩球。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;

  const GRID_SCALE = 4;   // 每个网格单元对应的 CSS 像素
  const BLOB_COUNT = 7;

  // 场强 → 颜色的渐变带:背景深紫 → 边缘橙红 → 核心亮黄
  const LAVA_STOPS = [
    { t: 0, color: { r: 12, g: 5, b: 26 } },
    { t: 0.42, color: { r: 38, g: 12, b: 56 } },
    { t: 0.52, color: { r: 120, g: 24, b: 70 } },
    { t: 0.6, color: { r: 235, g: 72, b: 46 } },
    { t: 0.72, color: { r: 255, g: 128, b: 44 } },
    { t: 0.88, color: { r: 255, g: 196, b: 90 } },
    { t: 1, color: { r: 255, g: 245, b: 190 } },
  ];

  class MetaballScene extends PU.Scene {
    constructor() {
      super({
        id: 'metaballs',
        name: '熔岩灯',
        nameEn: 'Lava Lamp',
        icon: '熔',
        hint: '移动指针,牵引一颗熔岩球',
      });
    }

    init(engine) {
      super.init(engine);
      this.lut = PU.Color.buildLUT(LAVA_STOPS);
      this.blobs = [];
      for (let i = 0; i < BLOB_COUNT; i++) {
        this.blobs.push({
          seedX: R.range(0, 100),
          seedY: R.range(100, 200),
          r: R.range(0.09, 0.17),   // 相对 min(w,h) 的半径
          drift: R.range(0.5, 1.1), // 游动速度
          x: 0, y: 0,
        });
      }
      this.buffer = null;
    }

    dispose() {
      this.blobs = null;
      this.buffer = null;
      this.imageData = null;
      this.lut = null;
    }

    onResize(w, h) {
      this.gw = Math.ceil(w / GRID_SCALE);
      this.gh = Math.ceil(h / GRID_SCALE);
      this.buffer = document.createElement('canvas');
      this.buffer.width = this.gw;
      this.buffer.height = this.gh;
      this.bctx = this.buffer.getContext('2d');
      this.imageData = this.bctx.createImageData(this.gw, this.gh);
    }

    update(dt, t) {
      const noise = PU.noise;
      const minDim = Math.min(this.w, this.h);

      for (let i = 0; i < this.blobs.length; i++) {
        const b = this.blobs[i];
        // 噪声场里平滑游动(直接采样位置,天然连续)
        b.x = this.w * (0.5 + 0.42 * noise.noise2D(b.seedX, t * 0.09 * b.drift));
        b.y = this.h * (0.5 + 0.42 * noise.noise2D(b.seedY, t * 0.11 * b.drift + 33));
        b.radPx = b.r * minDim * (1 + 0.12 * Math.sin(t * 0.8 + b.seedX));
      }

      // 第一颗球被指针牵引
      if (this.pointer.inside) {
        const lead = this.blobs[0];
        lead.x = M.lerp(lead.x, this.pointer.x, 0.85);
        lead.y = M.lerp(lead.y, this.pointer.y, 0.85);
      }
    }

    render(ctx) {
      const w = this.w, h = this.h;
      const gw = this.gw, gh = this.gh;
      const data = this.imageData.data;
      const lut = this.lut;
      const blobs = this.blobs;
      const nBlobs = blobs.length;

      // 预取网格坐标系下的球心与半径平方
      const bx = new Array(nBlobs);
      const by = new Array(nBlobs);
      const br2 = new Array(nBlobs);
      for (let i = 0; i < nBlobs; i++) {
        bx[i] = blobs[i].x / GRID_SCALE;
        by[i] = blobs[i].y / GRID_SCALE;
        const rg = blobs[i].radPx / GRID_SCALE;
        br2[i] = rg * rg;
      }

      // 逐格求场强:f = Σ r² / d²,再经 LUT 着色
      let ptr = 0;
      for (let gy = 0; gy < gh; gy++) {
        for (let gx = 0; gx < gw; gx++) {
          let field = 0;
          for (let i = 0; i < nBlobs; i++) {
            const dx = gx - bx[i];
            const dy = gy - by[i];
            field += br2[i] / (dx * dx + dy * dy + 1);
          }
          // 0.62 为等值面阈值附近的经验缩放
          let v = (field * 0.62 * 255) | 0;
          if (v > 255) v = 255;
          const c = lut[v];
          data[ptr] = c.r;
          data[ptr + 1] = c.g;
          data[ptr + 2] = c.b;
          data[ptr + 3] = 255;
          ptr += 4;
        }
      }

      this.bctx.putImageData(this.imageData, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.buffer, 0, 0, gw, gh, 0, 0, w, h);

      // 玻璃罩高光,增强"灯体"质感
      const gloss = ctx.createLinearGradient(0, 0, w, 0);
      gloss.addColorStop(0, 'rgba(255,255,255,0.05)');
      gloss.addColorStop(0.12, 'rgba(255,255,255,0)');
      gloss.addColorStop(0.88, 'rgba(255,255,255,0)');
      gloss.addColorStop(1, 'rgba(0,0,0,0.16)');
      ctx.fillStyle = gloss;
      ctx.fillRect(0, 0, w, h);
    }

    particleCount() {
      return this.blobs ? this.blobs.length : 0;
    }
  }

  PU.registerScene(new MetaballScene());
})();
