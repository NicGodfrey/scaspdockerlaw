/* ============================================================
 * 场景基类
 *
 * 生命周期:
 *   init(engine)   切入时调用,在这里分配资源
 *   onResize(w,h)  画布尺寸变化(init 后必然先调用一次)
 *   update(dt,t)   每帧逻辑,dt 为秒,t 为场景内累计时间
 *   render(ctx)    每帧绘制。约定:场景负责铺满整个画布背景
 *   dispose()      切出时调用,释放大对象引用
 *
 * 交互(可选实现):
 *   onPointerDown/Move/Up(x, y) 坐标为 CSS 像素
 * ============================================================ */
(function () {
  'use strict';

  class Scene {
    /**
     * @param {object} meta
     *   id      英文短标识(用于 URL hash 等)
     *   name    中文名
     *   nameEn  英文名
     *   icon    菜单里显示的单字图标(汉字)
     *   hint    交互提示文案
     */
    constructor(meta) {
      this.id = meta.id;
      this.name = meta.name;
      this.nameEn = meta.nameEn;
      this.icon = meta.icon || this.name.charAt(0);
      this.hint = meta.hint || '';
      this.engine = null;
      this.time = 0; // 场景内累计时间,init 时清零
    }

    /** 画布 CSS 宽度 */
    get w() { return this.engine ? this.engine.w : 0; }
    /** 画布 CSS 高度 */
    get h() { return this.engine ? this.engine.h : 0; }
    /** 指针当前位置与按压状态 */
    get pointer() { return this.engine.input; }

    /**
     * 基于画布面积的粒子预算:
     * base 为 1280x720 下的目标数量,大屏适度增加、小屏减少。
     */
    budget(base) {
      return this.engine.particleBudget(base);
    }

    /* ---- 以下由子类按需覆写 ---- */
    init(engine) { this.engine = engine; this.time = 0; }
    onResize(w, h) {}
    update(dt, t) {}
    render(ctx) {}
    dispose() {}
    onPointerDown(x, y) {}
    onPointerMove(x, y) {}
    onPointerUp(x, y) {}

    /** HUD 显示的活跃粒子数,子类覆写 */
    particleCount() { return 0; }
  }

  PU.Scene = Scene;
})();
