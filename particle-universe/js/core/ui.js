/* ============================================================
 * UI 覆盖层:标题、HUD、场景信息、控制栏、进度点、
 * 场景菜单、快捷键帮助、空闲自动隐藏。
 * 全部以 DOM 实现,叠在画布之上,样式见 style.css。
 * ============================================================ */
(function () {
  'use strict';

  const IDLE_HIDE_DELAY = 3.8; // 秒,无操作后隐藏界面

  function el(tag, className, parent, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }

  class UI {
    constructor(engine) {
      this.engine = engine;
      this.manager = engine.manager;
      this.root = document.getElementById('ui-root');
      this.idleTimer = 0;
      this.idle = false;
      this.menuOpen = false;
      this.helpOpen = false;

      this._build();
      this._bindKeyboard();

      this.manager.onSceneChange = (scene, index) => this._onSceneChange(scene, index);
    }

    /* ---------------------------------------------------------- */
    _build() {
      const root = this.root;

      // 左上:标题
      const title = el('div', 'pu-title', root);
      el('h1', null, title, PU.NAME);
      el('span', 'pu-title-en', title, PU.NAME_EN);

      // 右上:HUD 统计
      this.statsBox = el('div', 'pu-stats', root);
      this.fpsLabel = el('span', 'pu-fps', this.statsBox, 'FPS --');
      this.countLabel = el('span', 'pu-count', this.statsBox, '粒子 --');

      // 左下:场景信息
      this.infoBox = el('div', 'pu-scene-info', root);
      this.infoName = el('div', 'pu-scene-name', this.infoBox, '');
      this.infoNameEn = el('div', 'pu-scene-name-en', this.infoBox, '');
      this.infoHint = el('div', 'pu-scene-hint', this.infoBox, '');

      // 底部中间:进度点 + 控制栏
      const bottom = el('div', 'pu-bottom', root);
      this.dotsBox = el('div', 'pu-dots', bottom);
      const bar = el('div', 'pu-controls', bottom);

      this.btnPrev = this._button(bar, '◀', '上一个场景 (←)', () => this.manager.prev());
      this.btnPlay = this._button(bar, '❚❚', '暂停 / 继续 (空格)', () => this._togglePause());
      this.btnNext = this._button(bar, '▶', '下一个场景 (→)', () => this.manager.next());
      this.btnAuto = this._button(bar, '循环', '自动轮播 (A)', () => this._toggleAutoplay());
      this.btnMenu = this._button(bar, '菜单', '场景菜单 (M)', () => this.toggleMenu());
      this.btnHelp = this._button(bar, '?', '快捷键帮助 (H)', () => this.toggleHelp());
      this.btnFull = this._button(bar, '全屏', '全屏 (F)', () => this._toggleFullscreen());

      // 场景菜单(默认隐藏)
      this.menu = el('div', 'pu-menu pu-overlay', root);
      const menuInner = el('div', 'pu-menu-inner', this.menu);
      const menuHead = el('div', 'pu-overlay-head', menuInner);
      el('h2', null, menuHead, '选择场景');
      el('button', 'pu-close', menuHead, '×').addEventListener('click', () => this.toggleMenu());
      this.menuGrid = el('div', 'pu-menu-grid', menuInner);

      // 帮助面板(默认隐藏)
      this.help = el('div', 'pu-help pu-overlay', root);
      const helpInner = el('div', 'pu-help-inner', this.help);
      const helpHead = el('div', 'pu-overlay-head', helpInner);
      el('h2', null, helpHead, '快捷键');
      el('button', 'pu-close', helpHead, '×').addEventListener('click', () => this.toggleHelp());
      const helpList = el('div', 'pu-help-list', helpInner);
      const shortcuts = [
        ['← / →', '切换上一个 / 下一个场景'],
        ['空格', '暂停 / 继续'],
        ['A', '自动轮播开关'],
        ['M', '打开 / 关闭场景菜单'],
        ['H', '打开 / 关闭本帮助'],
        ['F', '全屏切换'],
        ['1 ~ 9', '快速跳转到对应场景'],
        ['Esc', '关闭弹层'],
        ['鼠标 / 触摸', '大部分场景支持交互,见左下角提示'],
      ];
      for (let i = 0; i < shortcuts.length; i++) {
        const row = el('div', 'pu-help-row', helpList);
        el('kbd', null, row, shortcuts[i][0]);
        el('span', null, row, shortcuts[i][1]);
      }

      // 点击遮罩关闭
      this.menu.addEventListener('click', (e) => {
        if (e.target === this.menu) this.toggleMenu();
      });
      this.help.addEventListener('click', (e) => {
        if (e.target === this.help) this.toggleHelp();
      });
    }

    _button(parent, label, tip, onClick) {
      const btn = el('button', 'pu-btn', parent, label);
      btn.title = tip;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick();
        this.notifyActivity();
      });
      return btn;
    }

    /** 场景注册完成后调用,生成菜单卡片与进度点 */
    buildSceneList() {
      const scenes = this.manager.scenes;

      this.menuGrid.innerHTML = '';
      this.dotsBox.innerHTML = '';
      this.dots = [];
      this.cards = [];

      for (let i = 0; i < scenes.length; i++) {
        const s = scenes[i];

        const card = el('button', 'pu-card', this.menuGrid);
        el('span', 'pu-card-icon', card, s.icon);
        const cardText = el('span', 'pu-card-text', card);
        el('span', 'pu-card-name', cardText, s.name);
        el('span', 'pu-card-name-en', cardText, s.nameEn);
        card.addEventListener('click', () => {
          this.manager.switchTo(i);
          this.toggleMenu(false);
        });
        this.cards.push(card);

        const dot = el('button', 'pu-dot', this.dotsBox);
        dot.title = s.name;
        dot.addEventListener('click', () => this.manager.switchTo(i));
        this.dots.push(dot);
      }
    }

    /* ---------------------------------------------------------- */
    _onSceneChange(scene, index) {
      this.infoName.textContent = scene.name;
      this.infoNameEn.textContent = scene.nameEn;
      this.infoHint.textContent = scene.hint;

      // 重新触发入场动画
      this.infoBox.classList.remove('pu-info-show');
      void this.infoBox.offsetWidth; // 强制 reflow
      this.infoBox.classList.add('pu-info-show');

      if (this.dots) {
        for (let i = 0; i < this.dots.length; i++) {
          this.dots[i].classList.toggle('active', i === index);
        }
      }
      if (this.cards) {
        for (let i = 0; i < this.cards.length; i++) {
          this.cards[i].classList.toggle('active', i === index);
        }
      }
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', '#' + scene.id);
      }
    }

    setStats(fps, particles) {
      this.fpsLabel.textContent = 'FPS ' + Math.round(fps);
      this.countLabel.textContent = '粒子 ' + particles;
    }

    /* ---------------------------------------------------------- */
    _togglePause() {
      const paused = this.engine.togglePause();
      this.btnPlay.textContent = paused ? '▶' : '❚❚';
      this.btnPlay.title = paused ? '继续 (空格)' : '暂停 (空格)';
    }

    _toggleAutoplay() {
      const on = this.manager.toggleAutoplay();
      this.btnAuto.classList.toggle('active', on);
    }

    _toggleFullscreen() {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    }

    toggleMenu(force) {
      this.menuOpen = force === undefined ? !this.menuOpen : force;
      this.menu.classList.toggle('open', this.menuOpen);
      if (this.menuOpen && this.helpOpen) this.toggleHelp(false);
    }

    toggleHelp(force) {
      this.helpOpen = force === undefined ? !this.helpOpen : force;
      this.help.classList.toggle('open', this.helpOpen);
      if (this.helpOpen && this.menuOpen) this.toggleMenu(false);
    }

    /* ---------------------------------------------------------- */
    _bindKeyboard() {
      window.addEventListener('keydown', (e) => {
        this.notifyActivity();
        switch (e.key) {
          case 'ArrowLeft': this.manager.prev(); break;
          case 'ArrowRight': this.manager.next(); break;
          case ' ':
            e.preventDefault();
            this._togglePause();
            break;
          case 'a': case 'A': this._toggleAutoplay(); break;
          case 'm': case 'M': this.toggleMenu(); break;
          case 'h': case 'H': case '?': this.toggleHelp(); break;
          case 'f': case 'F': this._toggleFullscreen(); break;
          case 'Escape':
            if (this.menuOpen) this.toggleMenu(false);
            if (this.helpOpen) this.toggleHelp(false);
            break;
          default: {
            // 数字键 1~9 快速跳转
            const n = parseInt(e.key, 10);
            if (!isNaN(n) && n >= 1 && n <= this.manager.count) {
              this.manager.switchTo(n - 1);
            }
          }
        }
      });
    }

    /* ---------------------------------------------------------- */
    /** 每帧由引擎调用,推进空闲隐藏计时 */
    update(dt) {
      if (this.menuOpen || this.helpOpen) {
        this._setIdle(false);
        return;
      }
      this.idleTimer += dt;
      if (this.idleTimer > IDLE_HIDE_DELAY && !this.idle) {
        this._setIdle(true);
      }
    }

    notifyActivity() {
      this.idleTimer = 0;
      if (this.idle) this._setIdle(false);
    }

    _setIdle(idle) {
      this.idle = idle;
      this.root.classList.toggle('pu-idle', idle);
    }
  }

  PU.UI = UI;
})();
