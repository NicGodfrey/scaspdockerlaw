/* ============================================================
 * 场景:字符雨 Digital Rain
 * 经典绿色数字雨:片假名与数字字符流,
 * 亮白流头拖着渐隐的荧光尾迹。点击可加速附近字符流。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;

  // 半角片假名 + 数字 + 少量符号,经典字符集
  function buildCharset() {
    const chars = [];
    for (let code = 0xFF66; code <= 0xFF9D; code++) {
      chars.push(String.fromCharCode(code));
    }
    for (let d = 0; d <= 9; d++) chars.push(String(d));
    const extra = ':・."=*+-<>|';
    for (let i = 0; i < extra.length; i++) chars.push(extra[i]);
    return chars;
  }

  class MatrixScene extends PU.Scene {
    constructor() {
      super({
        id: 'matrix',
        name: '字符雨',
        nameEn: 'Digital Rain',
        icon: '码',
        hint: '点击画面,加速附近的字符流',
      });
      this.charset = buildCharset();
    }

    init(engine) {
      super.init(engine);
      this.columns = [];
      this.firstFrame = true;
      this._setupColumns();
    }

    dispose() {
      this.columns = null;
    }

    onResize() {
      this._setupColumns();
      this.firstFrame = true;
    }

    _setupColumns() {
      this.fontSize = M.clamp(Math.round(this.w / 84), 14, 24);
      const cols = Math.ceil(this.w / this.fontSize);
      this.columns.length = 0;
      for (let i = 0; i < cols; i++) {
        this.columns.push(this._resetColumn({
          x: i * this.fontSize,
        }, true));
      }
    }

    _resetColumn(col, randomY) {
      const rows = this.h / this.fontSize;
      col.y = randomY ? R.range(-rows, rows * 0.6) : R.range(-rows * 0.6, -4);
      col.speed = R.range(7, 24);           // 行/秒
      col.boost = 0;                        // 点击加速
      col.trail = R.int(8, 26);             // 尾迹长度(行)
      col.headLight = R.range(0.85, 1);
      col.glitchRate = R.range(0.05, 0.3);  // 随机改写尾迹字符的概率
      return col;
    }

    update(dt, t) {
      const rows = this.h / this.fontSize;
      for (let i = 0; i < this.columns.length; i++) {
        const col = this.columns[i];
        col.boost = Math.max(0, col.boost - dt * 2.2);
        col.y += (col.speed * (1 + col.boost * 2.4)) * dt;
        // 头部离开屏幕且尾迹淡尽后重置
        if (col.y - col.trail > rows) {
          this._resetColumn(col, false);
        }
      }
    }

    render(ctx) {
      const w = this.w, h = this.h;
      const fs = this.fontSize;
      const charset = this.charset;

      // 首帧铺不透明底,此后用半透明覆盖产生余晖
      if (this.firstFrame) {
        ctx.fillStyle = '#010601';
        ctx.fillRect(0, 0, w, h);
        this.firstFrame = false;
      } else {
        ctx.fillStyle = 'rgba(1,6,1,0.16)';
        ctx.fillRect(0, 0, w, h);
      }

      ctx.font = fs + 'px "MS Gothic", "Osaka-Mono", monospace';
      ctx.textBaseline = 'top';

      for (let i = 0; i < this.columns.length; i++) {
        const col = this.columns[i];
        const headRow = Math.floor(col.y);
        const headY = headRow * fs;
        if (headY > h + fs) continue;

        // 流头:亮白绿
        if (headY > -fs) {
          const ch = charset[(Math.random() * charset.length) | 0];
          ctx.fillStyle = 'rgba(205,255,215,' + col.headLight.toFixed(2) + ')';
          ctx.fillText(ch, col.x, headY);
          // 头部辉光
          ctx.fillStyle = 'rgba(120,255,150,0.25)';
          ctx.fillText(ch, col.x, headY);
        }

        // 次头:亮绿(让新出现的字符先亮后被余晖接管)
        const secondY = (headRow - 1) * fs;
        if (secondY > -fs && secondY < h + fs && Math.random() < 0.85) {
          ctx.fillStyle = 'rgba(80,240,110,0.85)';
          ctx.fillText(charset[(Math.random() * charset.length) | 0], col.x, secondY);
        }

        // 尾迹内随机"改写"若干字符,制造闪烁的故障感
        if (Math.random() < col.glitchRate) {
          const gRow = headRow - R.int(2, col.trail);
          const gy = gRow * fs;
          if (gy > -fs && gy < h + fs) {
            ctx.fillStyle = 'rgba(30,160,60,0.5)';
            ctx.fillText(charset[(Math.random() * charset.length) | 0], col.x, gy);
          }
        }
      }
    }

    onPointerDown(x) {
      // 加速点击位置附近的字符流
      for (let i = 0; i < this.columns.length; i++) {
        const col = this.columns[i];
        const d = Math.abs(col.x - x);
        if (d < 180) {
          col.boost = Math.max(col.boost, M.map(d, 0, 180, 1.6, 0.2));
        }
      }
    }

    particleCount() {
      return this.columns ? this.columns.length : 0;
    }
  }

  PU.registerScene(new MatrixScene());
})();
