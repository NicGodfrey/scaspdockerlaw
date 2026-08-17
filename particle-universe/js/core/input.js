/* ============================================================
 * 输入系统:统一鼠标 / 触摸为指针事件,坐标为 CSS 像素。
 * 引擎把回调转发给当前场景。
 * ============================================================ */
(function () {
  'use strict';

  class Input {
    constructor(element) {
      this.element = element;
      this.x = 0;
      this.y = 0;
      this.down = false;
      this.inside = false;
      /** 由引擎赋值的回调:onDown/onMove/onUp,参数 (x, y) */
      this.onDown = null;
      this.onMove = null;
      this.onUp = null;
      /** 任意用户活动回调(用于 UI 自动隐藏) */
      this.onActivity = null;

      this._bind();
    }

    _toLocal(clientX, clientY) {
      const rect = this.element.getBoundingClientRect();
      this.x = clientX - rect.left;
      this.y = clientY - rect.top;
    }

    _bind() {
      const el = this.element;

      el.addEventListener('mousedown', (e) => {
        this._toLocal(e.clientX, e.clientY);
        this.down = true;
        if (this.onDown) this.onDown(this.x, this.y);
        this._activity();
      });

      window.addEventListener('mousemove', (e) => {
        this._toLocal(e.clientX, e.clientY);
        if (this.onMove) this.onMove(this.x, this.y);
        this._activity();
      });

      window.addEventListener('mouseup', () => {
        if (this.down) {
          this.down = false;
          if (this.onUp) this.onUp(this.x, this.y);
        }
        this._activity();
      });

      el.addEventListener('mouseenter', () => { this.inside = true; });
      el.addEventListener('mouseleave', () => { this.inside = false; });

      // 触摸支持:单指操作映射为指针
      el.addEventListener('touchstart', (e) => {
        const t = e.changedTouches[0];
        this._toLocal(t.clientX, t.clientY);
        this.down = true;
        this.inside = true;
        if (this.onDown) this.onDown(this.x, this.y);
        this._activity();
        e.preventDefault();
      }, { passive: false });

      el.addEventListener('touchmove', (e) => {
        const t = e.changedTouches[0];
        this._toLocal(t.clientX, t.clientY);
        if (this.onMove) this.onMove(this.x, this.y);
        this._activity();
        e.preventDefault();
      }, { passive: false });

      const touchEnd = (e) => {
        if (this.down) {
          this.down = false;
          if (this.onUp) this.onUp(this.x, this.y);
        }
        this._activity();
        e.preventDefault();
      };
      el.addEventListener('touchend', touchEnd, { passive: false });
      el.addEventListener('touchcancel', touchEnd, { passive: false });
    }

    _activity() {
      if (this.onActivity) this.onActivity();
    }
  }

  PU.Input = Input;
})();
