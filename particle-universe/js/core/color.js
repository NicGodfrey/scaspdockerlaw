/* ============================================================
 * 颜色工具库:格式转换、插值、渐变、预渲染光晕精灵
 * ============================================================ */
(function () {
  'use strict';

  const clamp01 = PU.Math.clamp01;

  const C = {
    /** 生成 hsla() 颜色字符串,h 单位为度 */
    hsla(h, s, l, a) {
      return 'hsla(' + h + ',' + s + '%,' + l + '%,' + (a === undefined ? 1 : a) + ')';
    },

    hsl(h, s, l) { return C.hsla(h, s, l, 1); },

    rgba(r, g, b, a) {
      return 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + (a === undefined ? 1 : a) + ')';
    },

    /** '#rgb' 或 '#rrggbb' 转 {r,g,b} */
    hexToRgb(hex) {
      let h = hex.replace('#', '');
      if (h.length === 3) {
        h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      }
      const n = parseInt(h, 16);
      return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    },

    /** {r,g,b} 在 RGB 空间线性插值 */
    lerpRgb(c1, c2, t) {
      return {
        r: c1.r + (c2.r - c1.r) * t,
        g: c1.g + (c2.g - c1.g) * t,
        b: c1.b + (c2.b - c1.b) * t,
      };
    },

    /**
     * HSL 转 RGB。h ∈ [0,360),s、l ∈ [0,100]。
     * 返回 {r,g,b},分量 0-255。
     */
    hslToRgb(h, s, l) {
      h = ((h % 360) + 360) % 360;
      s = clamp01(s / 100);
      l = clamp01(l / 100);
      const c = (1 - Math.abs(2 * l - 1)) * s;
      const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
      const m = l - c / 2;
      let r = 0, g = 0, b = 0;
      if (h < 60) { r = c; g = x; }
      else if (h < 120) { r = x; g = c; }
      else if (h < 180) { g = c; b = x; }
      else if (h < 240) { g = x; b = c; }
      else if (h < 300) { r = x; b = c; }
      else { r = c; b = x; }
      return {
        r: Math.round((r + m) * 255),
        g: Math.round((g + m) * 255),
        b: Math.round((b + m) * 255),
      };
    },

    /**
     * 多段渐变采样:stops 为 [{t, color:{r,g,b}}...](t 升序),
     * 返回 t 处插值出的 {r,g,b}。
     */
    sampleGradient(stops, t) {
      t = clamp01(t);
      if (t <= stops[0].t) return stops[0].color;
      for (let i = 1; i < stops.length; i++) {
        if (t <= stops[i].t) {
          const a = stops[i - 1], b = stops[i];
          const local = (t - a.t) / (b.t - a.t);
          return C.lerpRgb(a.color, b.color, local);
        }
      }
      return stops[stops.length - 1].color;
    },

    /**
     * 把渐变 stops 预采样成 256 项查找表,
     * 用于逐像素着色(如熔岩球场景)避免每帧插值。
     */
    buildLUT(stops) {
      const lut = new Array(256);
      for (let i = 0; i < 256; i++) {
        const c = C.sampleGradient(stops, i / 255);
        lut[i] = { r: c.r | 0, g: c.g | 0, b: c.b | 0 };
      }
      return lut;
    },

    /**
     * 预渲染一张径向光晕精灵图(离屏 canvas)。
     * 大量发光粒子用 drawImage 贴图比每帧建渐变快一个数量级。
     * stops: [[offset, cssColor], ...]
     */
    makeGlowSprite(radius, stops) {
      const size = Math.ceil(radius * 2);
      const cv = document.createElement('canvas');
      cv.width = size;
      cv.height = size;
      const g = cv.getContext('2d');
      const grad = g.createRadialGradient(radius, radius, 0, radius, radius, radius);
      for (let i = 0; i < stops.length; i++) {
        grad.addColorStop(stops[i][0], stops[i][1]);
      }
      g.fillStyle = grad;
      g.fillRect(0, 0, size, size);
      return cv;
    },

    /** 常用的白色柔光精灵(中心白、边缘透明) */
    makeSoftDot(radius, coreColor, edgeColor) {
      return C.makeGlowSprite(radius, [
        [0, coreColor || 'rgba(255,255,255,1)'],
        [0.35, coreColor || 'rgba(255,255,255,0.85)'],
        [1, edgeColor || 'rgba(255,255,255,0)'],
      ]);
    },
  };

  PU.Color = C;
})();
