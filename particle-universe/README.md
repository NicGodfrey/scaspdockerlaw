# 粒子宇宙 Particle Universe

一个**零依赖、纯原生**的 HTML5 Canvas 互动动画合集:自研的小型动画引擎 + 18 个风格各异的粒子/程序化动画场景,全部以 60 FPS 为目标实时渲染。

## 快速开始

无需安装任何依赖,两种方式任选:

```bash
# 方式一:直接用浏览器打开
open index.html          # macOS
xdg-open index.html      # Linux

# 方式二:起一个静态服务器(推荐)
python3 -m http.server 8080
# 然后访问 http://localhost:8080
```

## 场景一览

| # | 场景 | 英文名 | 交互 |
|---|------|--------|------|
| 1 | 星系漩涡 | Spiral Galaxy | 按住指针扭曲星流 |
| 2 | 曲速穿梭 | Warp Drive | 按住进入超光速 |
| 3 | 流星之夜 | Meteor Night | 点击召唤流星雨 |
| 4 | 极光之夜 | Aurora Night | 移动指针轻推光幕 |
| 5 | 烟花盛宴 | Fireworks Festival | 点击指定位置绽放 |
| 6 | 雷暴之夜 | Thunderstorm | 点击召唤闪电 |
| 7 | 月夜海浪 | Moonlit Waves | 点击水面荡开涟漪 |
| 8 | 静谧雪夜 | Silent Snowfall | 指针拨动雪花 |
| 9 | 樱花纷飞 | Sakura Drift | 点击绽放花瓣雨 |
| 10 | 分形森林 | Fractal Forest | 点击掀起一阵风 |
| 11 | 萤火之森 | Firefly Grove | 萤火虫向指针聚拢 |
| 12 | 暮色鸟群 | Dusk Flock | 指针引导,按住驱散 |
| 13 | 篝火 | Campfire | 点击拨起火星 |
| 14 | 字符雨 | Digital Rain | 点击加速字符流 |
| 15 | 双螺旋 | DNA Helix | 拖动改变转速 |
| 16 | 熔岩灯 | Lava Lamp | 指针牵引熔岩球 |
| 17 | 万花筒 | Kaleidoscope | 点击切换对称瓣数 |
| 18 | 谐振花纹 | Harmonograph | 点击换一幅新图 |

## 操作说明

| 按键 | 功能 |
|------|------|
| `←` / `→` | 上一个 / 下一个场景 |
| `空格` | 暂停 / 继续 |
| `A` | 自动轮播 |
| `M` | 场景菜单 |
| `H` | 快捷键帮助 |
| `F` | 全屏 |
| `1`~`9` | 快速跳转场景 |
| `Esc` | 关闭弹层 |

也支持 URL 直达:`index.html#fireworks`、`index.html#aurora` 等(id 见 `js/scenes/` 内各场景定义)。

## 技术要点

- **自研引擎**(`js/core/`):渲染主循环(高分屏 DPR 适配、帧间隔钳制)、场景生命周期管理与淡入淡出转场、自动轮播、统一鼠标/触摸输入、空闲自动隐藏的玻璃拟态 UI。
- **单纯形噪声**:手写 Simplex Noise 2D/3D 与 fBm 分形叠加,驱动极光、海浪、火焰湍流、萤火虫游荡等自然运动。
- **固定容量粒子池**:交换删除 + 池满覆写,烟花、火焰等高吞吐场景零 GC 抖动。
- **性能技巧**:预渲染发光精灵(取代每帧径向渐变)、颜色查找表(LUT)逐像素着色、低分辨率标量场放大(熔岩灯)、空间网格邻居查询(鸟群 O(n) 化)、静态景物离屏缓存(天际线、山脉、树影)。
- **程序化生成**:中点位移闪电、递归分形树(结构预生成 + 每帧摆动)、对数螺旋星系、谐振记录仪方程、可播种随机(mulberry32)保证景物可复现。

## 目录结构

```
particle-universe/
├── index.html           # 入口页面(脚本加载顺序即场景播放顺序)
├── css/style.css        # 界面样式
└── js/
    ├── main.js          # 装配引擎、场景与 UI
    ├── core/            # 引擎核心(13 个模块)
    │   ├── namespace.js #   全局命名空间与场景注册表
    │   ├── math.js      #   数学工具与二维向量
    │   ├── random.js    #   随机工具(含可播种 PRNG)
    │   ├── easing.js    #   30+ 缓动函数
    │   ├── color.js     #   颜色转换 / 渐变 / 发光精灵
    │   ├── noise.js     #   Simplex Noise 2D/3D + fBm
    │   ├── particle.js  #   粒子与固定容量粒子池
    │   ├── input.js     #   鼠标 / 触摸统一输入
    │   ├── stars.js     #   共享星空背景
    │   ├── scene.js     #   场景基类
    │   ├── scene-manager.js # 场景切换与转场
    │   ├── ui.js        #   控制栏 / 菜单 / 帮助 / HUD
    │   └── engine.js    #   主循环与画布管理
    └── scenes/          # 18 个动画场景
```

## 添加新场景

1. 在 `js/scenes/` 新建 `myscene.js`,继承 `PU.Scene` 并实现 `init` / `update` / `render`;
2. 文件末尾调用 `PU.registerScene(new MyScene())`;
3. 在 `index.html` 中按期望的播放顺序加入 `<script>` 标签即可。
