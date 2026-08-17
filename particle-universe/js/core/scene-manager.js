/* ============================================================
 * 场景管理器:切换、淡入淡出转场、自动轮播、输入转发
 * ============================================================ */
(function () {
  'use strict';

  const clamp01 = PU.Math.clamp01;
  const Easing = PU.Easing;

  const FADE_DURATION = 0.5;      // 单侧淡入/淡出时长(秒)
  const AUTOPLAY_INTERVAL = 24;   // 自动轮播间隔(秒)

  class SceneManager {
    constructor(engine) {
      this.engine = engine;
      this.scenes = [];
      this.index = -1;
      this.current = null;

      // 转场状态机:idle | out | in
      this.phase = 'idle';
      this.fade = 0;          // 黑幕透明度 0~1
      this.fadeTimer = 0;
      this.pendingIndex = -1;

      this.autoplay = false;
      this.autoplayTimer = 0;

      /** 场景切换后回调(UI 刷新用):fn(scene, index) */
      this.onSceneChange = null;
    }

    add(scene) {
      this.scenes.push(scene);
      return this;
    }

    get count() { return this.scenes.length; }

    /**
     * 切换到指定场景。
     * @param {number} i 目标下标(自动取模)
     * @param {boolean=} instant 跳过转场(首次进入时用)
     */
    switchTo(i, instant) {
      if (this.scenes.length === 0) return;
      const target = ((i % this.scenes.length) + this.scenes.length) % this.scenes.length;
      if (target === this.index && this.phase === 'idle') return;

      this.autoplayTimer = 0;

      if (instant) {
        this._activate(target);
        this.phase = 'in';
        this.fade = 1;
        this.fadeTimer = 0;
        return;
      }
      if (this.phase !== 'idle') {
        // 转场中改目标:直接更新待切换下标
        if (this.phase === 'out') this.pendingIndex = target;
        return;
      }
      this.pendingIndex = target;
      this.phase = 'out';
      this.fadeTimer = 0;
    }

    next() { this.switchTo(this.index + 1); }
    prev() { this.switchTo(this.index - 1); }

    toggleAutoplay() {
      this.autoplay = !this.autoplay;
      this.autoplayTimer = 0;
      return this.autoplay;
    }

    _activate(i) {
      if (this.current) {
        this.current.dispose();
      }
      this.index = i;
      this.current = this.scenes[i];
      this.current.init(this.engine);
      this.current.onResize(this.engine.w, this.engine.h);
      if (this.onSceneChange) {
        this.onSceneChange(this.current, this.index);
      }
    }

    update(dt, t) {
      // 转场推进
      if (this.phase === 'out') {
        this.fadeTimer += dt;
        this.fade = clamp01(this.fadeTimer / FADE_DURATION);
        if (this.fade >= 1) {
          this._activate(this.pendingIndex);
          this.pendingIndex = -1;
          this.phase = 'in';
          this.fadeTimer = 0;
        }
      } else if (this.phase === 'in') {
        this.fadeTimer += dt;
        this.fade = 1 - clamp01(this.fadeTimer / FADE_DURATION);
        if (this.fade <= 0) {
          this.phase = 'idle';
          this.fade = 0;
        }
      }

      // 自动轮播
      if (this.autoplay && this.phase === 'idle') {
        this.autoplayTimer += dt;
        if (this.autoplayTimer >= AUTOPLAY_INTERVAL) {
          this.autoplayTimer = 0;
          this.next();
        }
      }

      if (this.current) {
        this.current.time += dt;
        this.current.update(dt, this.current.time);
      }
    }

    render(ctx) {
      if (this.current) {
        this.current.render(ctx);
      }
      // 转场黑幕(用缓动让明暗变化更柔和)
      if (this.fade > 0) {
        const eased = Easing.sineInOut(this.fade);
        ctx.save();
        ctx.globalAlpha = eased;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, this.engine.w, this.engine.h);
        ctx.restore();
      }
    }

    resize(w, h) {
      if (this.current) this.current.onResize(w, h);
    }

    /* ---- 输入转发(转场半途不打断,仍交给当前场景) ---- */
    pointerDown(x, y) { if (this.current) this.current.onPointerDown(x, y); }
    pointerMove(x, y) { if (this.current) this.current.onPointerMove(x, y); }
    pointerUp(x, y) { if (this.current) this.current.onPointerUp(x, y); }
  }

  PU.SceneManager = SceneManager;
})();
