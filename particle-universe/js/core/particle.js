/* ============================================================
 * 通用粒子与固定容量粒子池
 * 池采用"交换删除"策略,避免每帧分配对象带来的 GC 抖动。
 * ============================================================ */
(function () {
  'use strict';

  class Particle {
    constructor() {
      this.reset();
    }

    /** 恢复默认值,spawn 时调用 */
    reset() {
      this.x = 0; this.y = 0;
      this.vx = 0; this.vy = 0;
      this.ax = 0; this.ay = 0;
      this.life = 1;          // 剩余寿命(秒)
      this.maxLife = 1;       // 总寿命(秒)
      this.size = 2;
      this.sizeEnd = -1;      // 若 >=0 则尺寸随寿命插值到该值
      this.alpha = 1;
      this.rotation = 0;
      this.spin = 0;          // 角速度(弧度/秒)
      this.drag = 1;          // 每秒速度保留比例(1 = 无阻力)
      this.hue = 0;
      this.sat = 100;
      this.light = 60;
      this.data = null;       // 场景自定义数据挂在这里
      return this;
    }

    /** 寿命进度 0(新生)→ 1(死亡) */
    get progress() {
      return 1 - this.life / this.maxLife;
    }

    /** 当前实际尺寸(考虑 sizeEnd 插值) */
    get currentSize() {
      if (this.sizeEnd < 0) return this.size;
      return this.size + (this.sizeEnd - this.size) * this.progress;
    }

    /**
     * 标准积分步:加速度 → 速度 → 位置,应用阻力与自旋。
     * 场景如需特殊运动学可不调用它,自行更新。
     */
    integrate(dt) {
      this.vx += this.ax * dt;
      this.vy += this.ay * dt;
      if (this.drag !== 1) {
        const k = Math.pow(this.drag, dt);
        this.vx *= k;
        this.vy *= k;
      }
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.rotation += this.spin * dt;
      this.life -= dt;
    }
  }

  class ParticlePool {
    /**
     * @param {number} capacity 池容量。满时 spawn 会覆写最老的粒子,
     * 保证持续性特效(火焰、烟花)不会因瞬时峰值而"断流"。
     */
    constructor(capacity) {
      this.capacity = capacity;
      this.items = new Array(capacity);
      for (let i = 0; i < capacity; i++) {
        this.items[i] = new Particle();
      }
      this.count = 0;
      this._cursor = 0; // 池满时循环覆写的游标
    }

    /** 取出一个已重置的粒子;调用方设置属性即可 */
    spawn() {
      if (this.count < this.capacity) {
        const p = this.items[this.count++];
        return p.reset();
      }
      // 池满:覆写最老的槽位
      const p = this.items[this._cursor];
      this._cursor = (this._cursor + 1) % this.capacity;
      return p.reset();
    }

    /** 按下标移除(与最后一个活跃粒子交换) */
    kill(index) {
      this.count--;
      const tmp = this.items[index];
      this.items[index] = this.items[this.count];
      this.items[this.count] = tmp;
    }

    clear() {
      this.count = 0;
      this._cursor = 0;
    }

    /**
     * 逐个更新:调用 fn(p, dt),若之后 p.life <= 0 则回收。
     * 传 null 则只做默认积分。
     */
    update(dt, fn) {
      for (let i = this.count - 1; i >= 0; i--) {
        const p = this.items[i];
        if (fn) fn(p, dt);
        else p.integrate(dt);
        if (p.life <= 0) this.kill(i);
      }
    }

    /** 遍历活跃粒子(渲染用) */
    each(fn) {
      for (let i = 0; i < this.count; i++) {
        fn(this.items[i], i);
      }
    }
  }

  PU.Particle = Particle;
  PU.ParticlePool = ParticlePool;
})();
