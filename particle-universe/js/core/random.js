/* ============================================================
 * 随机工具库:区间、挑选、高斯分布、几何采样、可播种随机
 * ============================================================ */
(function () {
  'use strict';

  const TAU = Math.PI * 2;

  // Box-Muller 每次生成一对高斯值,缓存第二个
  let gaussSpare = null;

  const R = {
    /** [min, max) 之间的浮点数;单参数时为 [0, min) */
    range(min, max) {
      if (max === undefined) { max = min; min = 0; }
      return min + Math.random() * (max - min);
    },

    /** [min, max] 之间的整数(含两端) */
    int(min, max) {
      return Math.floor(R.range(min, max + 1));
    },

    /** 从数组中随机取一个元素 */
    pick(arr) {
      return arr[(Math.random() * arr.length) | 0];
    },

    /** 随机 +1 或 -1 */
    sign() { return Math.random() < 0.5 ? -1 : 1; },

    /** 以概率 p 返回 true */
    chance(p) { return Math.random() < p; },

    /** 高斯分布随机数(Box-Muller 变换) */
    gaussian(mean, std) {
      mean = mean || 0;
      std = std === undefined ? 1 : std;
      if (gaussSpare !== null) {
        const v = gaussSpare;
        gaussSpare = null;
        return mean + v * std;
      }
      let u = 0, v = 0;
      while (u === 0) u = Math.random();
      while (v === 0) v = Math.random();
      const mag = Math.sqrt(-2 * Math.log(u));
      gaussSpare = mag * Math.sin(TAU * v);
      return mean + mag * Math.cos(TAU * v) * std;
    },

    /** 单位圆周上的点(可缩放半径) */
    onCircle(radius) {
      const r = radius === undefined ? 1 : radius;
      const a = Math.random() * TAU;
      return { x: Math.cos(a) * r, y: Math.sin(a) * r };
    },

    /** 单位圆盘内均匀分布的点(可缩放半径) */
    inCircle(radius) {
      const r = (radius === undefined ? 1 : radius) * Math.sqrt(Math.random());
      const a = Math.random() * TAU;
      return { x: Math.cos(a) * r, y: Math.sin(a) * r };
    },

    /** Fisher-Yates 原地洗牌 */
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      }
      return arr;
    },

    /**
     * 按权重随机挑选。
     * items 与 weights 等长,weights 为非负数。
     */
    weightedPick(items, weights) {
      let total = 0;
      for (let i = 0; i < weights.length; i++) total += weights[i];
      let target = Math.random() * total;
      for (let i = 0; i < items.length; i++) {
        target -= weights[i];
        if (target <= 0) return items[i];
      }
      return items[items.length - 1];
    },

    /**
     * 创建一个可播种的伪随机数生成器(mulberry32)。
     * 返回函数每次调用产生 [0,1) 的数,同种子序列一致。
     * 用于需要"可复现"的场景(如固定的山脉轮廓)。
     */
    seeded(seed) {
      let a = seed >>> 0;
      return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },
  };

  PU.Random = R;
})();
