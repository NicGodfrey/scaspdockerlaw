/* ============================================================
 * 粒子宇宙 Particle Universe
 * 全局命名空间与场景注册表
 * ============================================================ */
(function () {
  'use strict';

  const PU = {
    VERSION: '1.0.0',
    NAME: '粒子宇宙',
    NAME_EN: 'Particle Universe',
    /** 所有场景实例按脚本加载顺序注册到这里 */
    SceneRegistry: [],
  };

  /**
   * 注册一个场景实例。
   * 场景文件在被加载时调用,注册顺序即为播放顺序。
   */
  PU.registerScene = function (scene) {
    if (!scene || typeof scene.update !== 'function') {
      throw new Error('registerScene: 传入的不是有效场景对象');
    }
    PU.SceneRegistry.push(scene);
    return scene;
  };

  /* ------------------------------------------------------------
   * 运行时错误提示徽章:出错时在页面角落显示,方便排查。
   * ------------------------------------------------------------ */
  let badge = null;
  function showErrorBadge(message) {
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'pu-error-badge';
      badge.style.cssText = [
        'position:fixed', 'left:12px', 'bottom:12px', 'z-index:9999',
        'max-width:60vw', 'padding:10px 14px', 'border-radius:8px',
        'background:rgba(160,30,40,0.92)', 'color:#fff',
        'font:12px/1.5 monospace', 'white-space:pre-wrap',
        'box-shadow:0 4px 18px rgba(0,0,0,0.5)',
      ].join(';');
      document.body.appendChild(badge);
    }
    badge.textContent = 'Error: ' + message;
  }

  window.addEventListener('error', function (e) {
    showErrorBadge((e.message || 'unknown') + '\n' + (e.filename || '') + ':' + (e.lineno || 0));
  });
  window.addEventListener('unhandledrejection', function (e) {
    showErrorBadge('unhandled rejection: ' + (e.reason && e.reason.message ? e.reason.message : e.reason));
  });

  window.PU = PU;
})();
