/* ============================================================
 * 入口:装配引擎、场景与 UI,处理 URL hash 直达场景
 * ============================================================ */
(function () {
  'use strict';

  function boot() {
    const canvas = document.getElementById('stage');
    const engine = new PU.Engine(canvas);

    // 场景按脚本加载顺序注册
    for (let i = 0; i < PU.SceneRegistry.length; i++) {
      engine.manager.add(PU.SceneRegistry[i]);
    }

    engine.ui = new PU.UI(engine);
    engine.ui.buildSceneList();

    // 支持 #scene-id 直达指定场景
    let startIndex = 0;
    const hash = window.location.hash.replace('#', '');
    if (hash) {
      for (let i = 0; i < engine.manager.scenes.length; i++) {
        if (engine.manager.scenes[i].id === hash) {
          startIndex = i;
          break;
        }
      }
    }

    engine.start();
    engine.manager.switchTo(startIndex, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
