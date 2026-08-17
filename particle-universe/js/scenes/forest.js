/* ============================================================
 * 场景:分形森林 Fractal Forest
 * 三棵递归分形树经历"生长 → 盛放 → 落叶"的轮回,
 * 每一轮随机换一种树形与花色。点击掀起一阵风。
 *
 * 树结构在换代时一次性生成(相对角度/长度比例),
 * 每帧只根据风与生长进度重算绝对坐标,保证树形稳定。
 * ============================================================ */
(function () {
  'use strict';

  const M = PU.Math;
  const R = PU.Random;
  const TAU = M.TAU;

  const GROW_TIME = 7;
  const BLOOM_TIME = 9;
  const SHED_TIME = 6;
  const MAX_DEPTH = 8;

  // 每轮随机挑选的花色主题
  const CANOPY_THEMES = [
    { name: 'sakura', hues: [335, 345, 350], sat: 70, light: 80 },
    { name: 'spring', hues: [95, 110, 130], sat: 55, light: 62 },
    { name: 'autumn', hues: [25, 38, 12], sat: 85, light: 58 },
  ];

  class ForestScene extends PU.Scene {
    constructor() {
      super({
        id: 'forest',
        name: '分形森林',
        nameEn: 'Fractal Forest',
        icon: '木',
        hint: '点击画面,掀起一阵风;树会生长、盛放、凋零、重生',
      });
    }

    init(engine) {
      super.init(engine);
      this.leaves = new PU.ParticlePool(this.budget(420));
      this.starField = new PU.StarField(this.budget(160), { maxYRatio: 0.6, twinkle: 0.5 });
      this.moonSprite = PU.Color.makeGlowSprite(90, [
        [0, 'rgba(255,252,238,1)'],
        [0.24, 'rgba(255,250,232,1)'],
        [0.32, 'rgba(240,238,215,0.3)'],
        [1, 'rgba(235,232,210,0)'],
      ]);
      this.gust = 0;         // 阵风强度
      this.cycleTime = 0;
      this.phase = 'grow';   // grow | bloom | shed
      this.tips = [];        // 每帧收集的枝梢绝对位置(落叶来源)
      this._leafAccum = 0;
      this._reseed();
    }

    dispose() {
      this.leaves = null;
      this.starField = null;
      this.moonSprite = null;
      this.trees = null;
      this.tips = null;
    }

    onResize(w, h) {
      this.starField.resize(w, h);
    }

    /** 开始新一轮:随机树结构与花色 */
    _reseed() {
      this.theme = R.pick(CANOPY_THEMES);
      this.trees = [];
      const positions = [0.22, 0.5, 0.78];
      for (let i = 0; i < 3; i++) {
        this.trees.push({
          xRatio: positions[i] + R.range(-0.04, 0.04),
          heightRatio: R.range(0.16, 0.22),
          phaseOff: R.range(0, TAU),
          lean: R.range(-0.06, 0.06),
          root: this._buildTree(R.int(1, 1e9)),
        });
      }
    }

    /**
     * 生成树的静态结构:
     * 每个节点保存相对父枝的角度偏移与长度比例。
     */
    _buildTree(seed) {
      const rand = R.seeded(seed);
      const build = (delta, lenRatio, depth) => {
        const node = { delta: delta, lenRatio: lenRatio, depth: depth, children: null, tip: null };
        if (depth <= 1) {
          node.tip = {
            hueIdx: rand(),
            hueJit: (rand() - 0.5) * 10,
            r: 2.2 + rand() * 3.4,
            alphaJit: 0.35 + rand() * 0.4,
            ox: (rand() - 0.5) * 8,
            oy: (rand() - 0.5) * 8,
          };
          return node;
        }
        node.children = [];
        const spread = 0.38 + rand() * 0.3;
        node.children.push(build(-spread, 0.68 + rand() * 0.14, depth - 1));
        node.children.push(build(spread, 0.68 + rand() * 0.14, depth - 1));
        if (rand() < 0.28 && depth < MAX_DEPTH - 1) {
          node.children.push(build((rand() - 0.5) * 0.5, 0.62, depth - 1));
        }
        return node;
      };
      return build(0, 1, MAX_DEPTH);
    }

    /* ---------------------------------------------------------- */
    update(dt, t) {
      this.cycleTime += dt;
      if (this.phase === 'grow' && this.cycleTime >= GROW_TIME) {
        this.phase = 'bloom';
        this.cycleTime = 0;
      } else if (this.phase === 'bloom' && this.cycleTime >= BLOOM_TIME) {
        this.phase = 'shed';
        this.cycleTime = 0;
      } else if (this.phase === 'shed' && this.cycleTime >= SHED_TIME) {
        this.phase = 'grow';
        this.cycleTime = 0;
        this._reseed();
      }

      this.gust = Math.max(0, this.gust - dt * 0.5);

      // 盛放期缓慢飘叶,凋零期密集落叶
      let spawnRate = 0;
      if (this.phase === 'bloom') spawnRate = 2 + this.gust * 26;
      else if (this.phase === 'shed') spawnRate = 26 + this.gust * 30;

      if (this.tips.length > 0 && spawnRate > 0) {
        this._leafAccum += spawnRate * dt;
        while (this._leafAccum >= 1) {
          this._leafAccum -= 1;
          const tip = R.pick(this.tips);
          const p = this.leaves.spawn();
          p.x = tip.x + R.range(-4, 4);
          p.y = tip.y + R.range(-4, 4);
          p.vx = R.range(-6, 14);
          p.vy = R.range(4, 18);
          p.maxLife = p.life = R.range(3.5, 6);
          p.size = R.range(1.6, 3);
          p.hue = R.pick(this.theme.hues) + R.range(-6, 6);
          p.sat = this.theme.sat;
          p.light = this.theme.light;
          p.rotation = R.range(0, TAU);
          p.spin = R.range(-2.4, 2.4);
          p.data = { swayPhase: R.range(0, TAU), swayAmp: R.range(10, 30) };
        }
      }

      const wind = PU.noise.noise2D(t * 0.14, 5.5) * 22 + this.gust * 90;
      this.leaves.update(dt, (p, step) => {
        p.vy = Math.min(p.vy + 26 * step, 46);
        p.x += (p.vx + wind + Math.sin(t * 2 + p.data.swayPhase) * p.data.swayAmp) * step;
        p.y += p.vy * step;
        p.rotation += p.spin * step;
        p.life -= step;
        if (p.y > this.h * 0.92) p.life -= step * 3; // 落地后快速消隐
      });
    }

    /* ---------------------------------------------------------- */
    render(ctx) {
      const w = this.w, h = this.h;
      const t = this.time;

      // 暮色天空
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0a0e24');
      sky.addColorStop(0.55, '#1c1e40');
      sky.addColorStop(0.8, '#3a2f52');
      sky.addColorStop(1, '#4d3a58');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      this.starField.render(ctx, t, 0.85);

      const moonR = Math.min(w, h) * 0.12;
      ctx.drawImage(this.moonSprite, w * 0.18 - moonR, h * 0.18 - moonR, moonR * 2, moonR * 2);

      // 地面
      const ground = ctx.createLinearGradient(0, h * 0.82, 0, h);
      ground.addColorStop(0, '#131226');
      ground.addColorStop(1, '#080714');
      ctx.fillStyle = ground;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.88);
      ctx.quadraticCurveTo(w * 0.5, h * 0.82, w, h * 0.88);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // 生长进度与树冠透明度
      let growth = 1, canopyAlpha = 1;
      if (this.phase === 'grow') {
        growth = PU.Easing.cubicOut(this.cycleTime / GROW_TIME);
        canopyAlpha = M.clamp01((growth - 0.55) / 0.45);
      } else if (this.phase === 'shed') {
        canopyAlpha = 1 - PU.Easing.quadIn(this.cycleTime / SHED_TIME);
      }

      this.tips.length = 0;
      for (let i = 0; i < this.trees.length; i++) {
        this._renderTree(ctx, this.trees[i], growth, canopyAlpha, t);
      }

      // 落叶
      for (let i = 0; i < this.leaves.count; i++) {
        const p = this.leaves.items[i];
        const alpha = M.clamp01(p.life / 1.2) * 0.92;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = 'hsla(' + p.hue + ',' + p.sat + '%,' + p.light + '%,' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.5, p.size * 0.8, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    /**
     * 按预生成结构绘制一棵树。
     * 摆动量按层级加权:末梢摆动大,主干几乎不动。
     */
    _renderTree(ctx, tree, growth, canopyAlpha, t) {
      const h = this.h;
      const baseX = this.w * tree.xRatio;
      const baseY = h * 0.885;
      const trunkLen = h * tree.heightRatio * 0.42;
      const windSway = PU.noise.noise2D(t * 0.2, tree.phaseOff * 13.7) * 0.035 + this.gust * 0.12;
      const maxDepthNow = growth * MAX_DEPTH;
      const theme = this.theme;
      const tips = this.tips;

      ctx.strokeStyle = '#171126';
      ctx.lineCap = 'round';

      const drawNode = (node, x, y, parentAngle, parentLen) => {
        const level = MAX_DEPTH - node.depth; // 0 = 主干
        if (level >= maxDepthNow) return;

        const segGrow = M.clamp01(maxDepthNow - level);
        const swayFactor = (level * level) / (MAX_DEPTH * MAX_DEPTH);
        const sway = Math.sin(t * 1.7 + level * 0.8 + tree.phaseOff) * 0.02 * level * 0.35
          + windSway * swayFactor * 6;
        const angle = parentAngle + node.delta + sway;
        const len = parentLen * node.lenRatio * segGrow;
        const nx = x + Math.cos(angle) * len;
        const ny = y + Math.sin(angle) * len;

        ctx.lineWidth = Math.max(0.7, node.depth * 1.15);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(nx, ny);
        ctx.stroke();

        if (node.tip) {
          if (segGrow >= 1) {
            tips.push({ x: nx, y: ny });
            if (canopyAlpha > 0.02) {
              const tip = node.tip;
              const hue = theme.hues[(tip.hueIdx * theme.hues.length) | 0] + tip.hueJit;
              ctx.fillStyle = 'hsla(' + hue.toFixed(0) + ',' + theme.sat + '%,' + theme.light + '%,' +
                (canopyAlpha * tip.alphaJit).toFixed(3) + ')';
              ctx.beginPath();
              ctx.arc(nx + tip.ox, ny + tip.oy, tip.r, 0, TAU);
              ctx.fill();
            }
          }
          return;
        }

        for (let c = 0; c < node.children.length; c++) {
          drawNode(node.children[c], nx, ny, angle, parentLen * node.lenRatio);
        }
      };

      drawNode(tree.root, baseX, baseY, -M.HALF_PI + tree.lean, trunkLen);
    }

    onPointerDown() {
      this.gust = 1;
    }

    particleCount() {
      return this.leaves ? this.leaves.count : 0;
    }
  }

  PU.registerScene(new ForestScene());
})();
