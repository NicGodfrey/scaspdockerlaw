/* ============================================================
 * 引擎:画布管理、高分屏适配、主循环、FPS 统计、粒子预算
 * ============================================================ */
(function () {
  'use strict';

  const clamp = PU.Math.clamp;

  const MAX_DT = 0.05;        // 最大帧间隔,防止切后台回来粒子飞散
  const STATS_INTERVAL = 0.3; // HUD 刷新周期(秒)

  class Engine {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.w = 0; // CSS 像素宽
      this.h = 0; // CSS 像素高

      this.paused = false;
      this.globalTime = 0;

      this._lastFrame = 0;
      this._fps = 60;
      this._statsTimer = 0;
      this._running = false;

      this.manager = new PU.SceneManager(this);
      this.ui = null; // 由 main.js 装配

      this.input = new PU.Input(canvas);
      this.input.onDown = (x, y) => this.manager.pointerDown(x, y);
      this.input.onMove = (x, y) => this.manager.pointerMove(x, y);
      this.input.onUp = (x, y) => this.manager.pointerUp(x, y);
      this.input.onActivity = () => { if (this.ui) this.ui.notifyActivity(); };

      window.addEventListener('resize', () => this._resize());
      this._resize();
    }

    _resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
      this.canvas.style.width = this.w + 'px';
      this.canvas.style.height = this.h + 'px';
      this.manager.resize(this.w, this.h);
    }

    /**
     * 基于画布面积给出粒子预算。
     * base 为 1280x720 基准数量;按面积开方缩放,并夹在 [0.6, 1.5]。
     */
    particleBudget(base) {
      const q = clamp(Math.sqrt((this.w * this.h) / (1280 * 720)), 0.6, 1.5);
      return Math.round(base * q);
    }

    togglePause() {
      this.paused = !this.paused;
      return this.paused;
    }

    start() {
      if (this._running) return;
      this._running = true;
      this._lastFrame = performance.now();
      const loop = (now) => {
        if (!this._running) return;
        this._frame(now);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    stop() { this._running = false; }

    _frame(now) {
      let dt = (now - this._lastFrame) / 1000;
      this._lastFrame = now;
      dt = clamp(dt, 0, MAX_DT);

      // FPS 指数滑动平均(dt=0 的帧跳过,避免除零)
      if (dt > 0) {
        const inst = 1 / dt;
        this._fps += (inst - this._fps) * 0.08;
      }

      if (!this.paused) {
        this.globalTime += dt;
        this.manager.update(dt, this.globalTime);
      }

      // 高分屏:逻辑坐标使用 CSS 像素
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.manager.render(ctx);

      if (this.ui) {
        this.ui.update(dt);
        this._statsTimer += dt;
        if (this._statsTimer >= STATS_INTERVAL) {
          this._statsTimer = 0;
          const count = this.manager.current ? this.manager.current.particleCount() : 0;
          this.ui.setStats(this._fps, count);
        }
      }
    }
  }

  PU.Engine = Engine;
})();
