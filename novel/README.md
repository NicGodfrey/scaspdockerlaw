# 《万古熔炉》

原创东方玄幻长篇写作工程。人物、地名、功法、势力均为本项目自创。

本仓库**不收录、不爬取任何在版权保护期内的小说原文**。类型技法（节奏、打脸三拍、境界可视化、代价机）可以学习；受保护的文字、人物与情节不能。

## 结构

```
novel/
  data/world.json          十五卷设定、伏笔账本、实体池
  docs/style-spec.md       可执行的文风契约
  docs/story-bible.md      故事圣经
  docs/arc-01-plot.md      第一弧手写细纲
  engine/                  大纲生成 + 连贯性校验 + 成稿检查
  outline/                 生成物：outline.json / outline.md / cards/
  manuscript/volume-01/    已写成的正文（第 1–11 章，第一弧）
  tests/
```

## 用法

```bash
python3 -m novel.engine.cli build    # 生成 1000 章大纲
python3 -m novel.engine.cli check    # 大纲规范校验（11 条）
python3 -m novel.engine.cli stats    # 卷/弧/爽点统计
python3 -m novel.engine.cli card 42  # 打印第 42 章写作卡
python3 -m novel.engine.cli cards    # 写出全部 1000 张写作卡
python3 -m novel.engine.cli prose    # 校验已写成的正文
python3 -m unittest discover -s novel/tests -t .
```

## 已经落地的正文

第一弧《残炉·拜师传承》第 1–11 章已按文风规范写成：

测灵无根 → 当众退婚 → 炉灵小九醒来 → 祠堂不跪 → 败给赵铁山 → 熔羞耻换半招 → 看铁、烧三年寿元 → 看穿无根是炉吞了灵根 → 重铸青纹铁 → 演武场翻盘、玉牌认主 → 雷莽入伙，消息传到落云渡。

其余 989 章的节拍、标题、境界、伏笔、钩子已在大纲里排好，用 `cli card N` 对着写。

## 结局定调（剧透）

苏烬走到万古境，把熔炉投进熔炉。九域再无人记得他。云篆城一个铁匠铺的少年捡到一枚缺足的铜片。
