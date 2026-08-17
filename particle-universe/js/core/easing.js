/* ============================================================
 * 缓动函数库
 * 所有函数接受归一化进度 t ∈ [0,1],返回缓动后的值。
 * 命名遵循 Robert Penner 惯例:In 加速、Out 减速、InOut 先加后减。
 * ============================================================ */
(function () {
  'use strict';

  const PI = Math.PI;
  const HALF_PI = PI / 2;

  const E = {
    linear(t) { return t; },

    quadIn(t) { return t * t; },
    quadOut(t) { return t * (2 - t); },
    quadInOut(t) {
      return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
    },

    cubicIn(t) { return t * t * t; },
    cubicOut(t) { const p = t - 1; return p * p * p + 1; },
    cubicInOut(t) {
      return t < 0.5
        ? 4 * t * t * t
        : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1;
    },

    quartIn(t) { return t * t * t * t; },
    quartOut(t) { const p = t - 1; return 1 - p * p * p * p; },
    quartInOut(t) {
      if (t < 0.5) return 8 * t * t * t * t;
      const p = t - 1;
      return 1 - 8 * p * p * p * p;
    },

    quintIn(t) { return t * t * t * t * t; },
    quintOut(t) { const p = t - 1; return p * p * p * p * p + 1; },
    quintInOut(t) {
      if (t < 0.5) return 16 * t * t * t * t * t;
      const p = 2 * t - 2;
      return 0.5 * p * p * p * p * p + 1;
    },

    sineIn(t) { return 1 - Math.cos(t * HALF_PI); },
    sineOut(t) { return Math.sin(t * HALF_PI); },
    sineInOut(t) { return 0.5 * (1 - Math.cos(PI * t)); },

    expoIn(t) { return t === 0 ? 0 : Math.pow(2, 10 * (t - 1)); },
    expoOut(t) { return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); },
    expoInOut(t) {
      if (t === 0 || t === 1) return t;
      return t < 0.5
        ? 0.5 * Math.pow(2, 20 * t - 10)
        : 1 - 0.5 * Math.pow(2, -20 * t + 10);
    },

    circIn(t) { return 1 - Math.sqrt(1 - t * t); },
    circOut(t) { const p = t - 1; return Math.sqrt(1 - p * p); },
    circInOut(t) {
      if (t < 0.5) return 0.5 * (1 - Math.sqrt(1 - 4 * t * t));
      const p = 2 * t - 2;
      return 0.5 * (Math.sqrt(1 - p * p) + 1);
    },

    backIn(t) {
      const s = 1.70158;
      return t * t * ((s + 1) * t - s);
    },
    backOut(t) {
      const s = 1.70158;
      const p = t - 1;
      return p * p * ((s + 1) * p + s) + 1;
    },
    backInOut(t) {
      const s = 1.70158 * 1.525;
      let p = t * 2;
      if (p < 1) return 0.5 * (p * p * ((s + 1) * p - s));
      p -= 2;
      return 0.5 * (p * p * ((s + 1) * p + s) + 2);
    },

    elasticIn(t) {
      if (t === 0 || t === 1) return t;
      return -Math.pow(2, 10 * (t - 1)) * Math.sin((t - 1.075) * (2 * PI) / 0.3);
    },
    elasticOut(t) {
      if (t === 0 || t === 1) return t;
      return Math.pow(2, -10 * t) * Math.sin((t - 0.075) * (2 * PI) / 0.3) + 1;
    },
    elasticInOut(t) {
      if (t === 0 || t === 1) return t;
      const p = t * 2 - 1;
      if (p < 0) {
        return -0.5 * Math.pow(2, 10 * p) * Math.sin((p - 0.1125) * (2 * PI) / 0.45);
      }
      return Math.pow(2, -10 * p) * Math.sin((p - 0.1125) * (2 * PI) / 0.45) * 0.5 + 1;
    },

    bounceOut(t) {
      const n1 = 7.5625, d1 = 2.75;
      if (t < 1 / d1) return n1 * t * t;
      if (t < 2 / d1) { t -= 1.5 / d1; return n1 * t * t + 0.75; }
      if (t < 2.5 / d1) { t -= 2.25 / d1; return n1 * t * t + 0.9375; }
      t -= 2.625 / d1;
      return n1 * t * t + 0.984375;
    },
    bounceIn(t) { return 1 - E.bounceOut(1 - t); },
    bounceInOut(t) {
      return t < 0.5
        ? (1 - E.bounceOut(1 - 2 * t)) * 0.5
        : (1 + E.bounceOut(2 * t - 1)) * 0.5;
    },
  };

  PU.Easing = E;
})();
