"""弧型与节拍文法。

一「弧」(Arc) 是 8–20 章的完整闭环：目标 → 阻碍 → 代价 → 达成。
每个弧型定义一串带权节拍 (Beat)；权重决定该节拍分到多少章。

节拍类型
--------
引入  建立目标与舞台
摩擦  第一次碰壁，压力具体化
升级  对手加码，赌注变大
受挫  主角实打实地输一次
蓄力  找办法、埋伏笔、付代价
顿悟  想通关键，解法成形
反转  局势翻转，打脸开始
高潮  弧的最大爽点
收束  清算战果
余波  格局变化，接下一弧
"""

from __future__ import annotations

from dataclasses import dataclass

# 节拍在章节中的功能标签，用于渲染与校验
BEATS = ["引入", "摩擦", "升级", "受挫", "蓄力", "顿悟", "反转", "高潮", "收束", "余波"]

#: 各节拍默认的爽点等级（0 小 / 1 中 / 2 大）
BEAT_PAYOFF = {
    "引入": 0,
    "摩擦": 0,
    "升级": 0,
    "受挫": 0,
    "蓄力": 0,
    "顿悟": 1,
    "反转": 1,
    "高潮": 2,
    "收束": 1,
    "余波": 0,
}


@dataclass(frozen=True)
class Archetype:
    """一个弧型：名字 + 带权节拍序列 + 主导实体类别。"""

    name: str
    beats: tuple[tuple[str, int], ...]
    focus: str  # foes / places / items / arts —— 决定标题主要用哪个实体池
    summary: str

    @property
    def weight_total(self) -> int:
        return sum(w for _, w in self.beats)


ARCHETYPES: tuple[Archetype, ...] = (
    Archetype(
        "入城立威",
        (("引入", 2), ("摩擦", 2), ("升级", 2), ("受挫", 1), ("蓄力", 1), ("反转", 2), ("高潮", 2), ("余波", 1)),
        "places",
        "初到陌生地界，被本地势力轻视，以一战定名分",
    ),
    Archetype(
        "秘境夺宝",
        (("引入", 1), ("摩擦", 2), ("升级", 2), ("受挫", 2), ("蓄力", 2), ("顿悟", 1), ("高潮", 2), ("收束", 1)),
        "items",
        "众人入秘境争夺至宝，主角在绝境中另辟蹊径",
    ),
    Archetype(
        "宗门大比",
        (("引入", 2), ("摩擦", 1), ("升级", 3), ("受挫", 1), ("蓄力", 1), ("反转", 1), ("高潮", 3), ("收束", 1)),
        "foes",
        "台上一轮轮打，台下一层层算，最后连挑数强",
    ),
    Archetype(
        "追杀逃亡",
        (("引入", 1), ("升级", 3), ("受挫", 3), ("蓄力", 2), ("顿悟", 1), ("反转", 2), ("高潮", 2)),
        "places",
        "被远超自己的势力追杀，一路逃、一路变强、最后回身反咬",
    ),
    Archetype(
        "拜师传承",
        (("引入", 2), ("摩擦", 2), ("受挫", 2), ("蓄力", 3), ("顿悟", 3), ("高潮", 1), ("余波", 1)),
        "arts",
        "获得一门道统，但传承本身设有考验与陷阱",
    ),
    Archetype(
        "家族清算",
        (("引入", 1), ("摩擦", 2), ("升级", 2), ("受挫", 2), ("蓄力", 1), ("反转", 3), ("高潮", 3), ("收束", 2)),
        "foes",
        "旧账总要算，把当年轻视过他的人一个个请回台上",
    ),
    Archetype(
        "拍卖夺宝",
        (("引入", 2), ("摩擦", 2), ("升级", 3), ("反转", 2), ("高潮", 2), ("余波", 1)),
        "items",
        "明面上比钱，暗地里比命，散场之后才是正戏",
    ),
    Archetype(
        "试炼塔",
        (("引入", 1), ("升级", 4), ("受挫", 2), ("蓄力", 1), ("顿悟", 2), ("高潮", 2), ("收束", 1)),
        "arts",
        "一层层往上闯，每层规则不同，榜单被逐条改写",
    ),
    Archetype(
        "妖潮守城",
        (("引入", 2), ("升级", 3), ("受挫", 3), ("蓄力", 1), ("反转", 1), ("高潮", 3), ("余波", 2)),
        "places",
        "守一座必守之城，代价是必须有人留下",
    ),
    Archetype(
        "古战场",
        (("引入", 2), ("摩擦", 1), ("升级", 2), ("受挫", 2), ("蓄力", 2), ("顿悟", 2), ("高潮", 2), ("收束", 1)),
        "items",
        "在万年前的战场遗骸里，翻出与自己有关的东西",
    ),
    Archetype(
        "禁地探秘",
        (("引入", 2), ("摩擦", 2), ("受挫", 2), ("蓄力", 2), ("顿悟", 2), ("反转", 2), ("高潮", 2)),
        "places",
        "闯入被明令封禁之地，带出一个足以改变格局的真相",
    ),
    Archetype(
        "天骄争锋",
        (("引入", 1), ("摩擦", 2), ("升级", 3), ("受挫", 1), ("蓄力", 1), ("反转", 2), ("高潮", 3), ("余波", 1)),
        "foes",
        "同代最强的几个人凑齐，一战定这一代的次序",
    ),
    Archetype(
        "国战",
        (("引入", 2), ("升级", 3), ("受挫", 3), ("蓄力", 2), ("反转", 2), ("高潮", 3), ("收束", 2), ("余波", 1)),
        "places",
        "势力级的全面战争，个人武力开始被战略稀释",
    ),
    Archetype(
        "情劫",
        (("引入", 2), ("摩擦", 2), ("受挫", 3), ("蓄力", 2), ("顿悟", 2), ("高潮", 2), ("余波", 2)),
        "foes",
        "熔炉要烧掉的正是他最不想失去的那部分",
    ),
    Archetype(
        "身世揭晓",
        (("引入", 1), ("摩擦", 1), ("升级", 2), ("受挫", 2), ("蓄力", 2), ("顿悟", 3), ("反转", 3), ("高潮", 2), ("收束", 1)),
        "items",
        "一件旧物牵出一段旧事，主角的来历被改写",
    ),
    Archetype(
        "邪教清剿",
        (("引入", 2), ("摩擦", 2), ("升级", 2), ("受挫", 2), ("蓄力", 1), ("反转", 2), ("高潮", 3), ("收束", 1)),
        "foes",
        "顺着一条人命线摸上去，端掉一个盘踞多年的窝",
    ),
    Archetype(
        "论道破局",
        (("引入", 2), ("摩擦", 2), ("蓄力", 2), ("顿悟", 3), ("反转", 2), ("高潮", 2), ("余波", 1)),
        "arts",
        "不靠拳头靠道理，把对方的道理拆给所有人看",
    ),
    Archetype(
        "叛徒清洗",
        (("引入", 1), ("摩擦", 2), ("受挫", 3), ("蓄力", 2), ("反转", 3), ("高潮", 2), ("收束", 2)),
        "foes",
        "身边人出了问题，最疼的一刀总是从里面捅出来的",
    ),
)

ARCHETYPE_BY_NAME = {a.name: a for a in ARCHETYPES}


def expand_beats(archetype: Archetype, chapters: int) -> list[str]:
    """把弧型的带权节拍摊成恰好 `chapters` 个节拍标签。

    使用最大余数法分配，保证总数精确，且每个节拍至少占 1 章
    （章数不足时按顺序截断，优先保留靠前与高潮节拍）。
    """
    if chapters <= 0:
        return []

    beats = list(archetype.beats)

    # 章数少于节拍数：保留骨干（引入 + 高潮 + 首尾），按原顺序取前 N 个关键节拍
    if chapters < len(beats):
        priority = ["高潮", "引入", "反转", "受挫", "升级", "顿悟", "摩擦", "收束", "蓄力", "余波"]
        keep: list[tuple[str, int]] = []
        for tag in priority:
            for b in beats:
                if b[0] == tag and b not in keep:
                    keep.append(b)
                    break
            if len(keep) == chapters:
                break
        beats = [b for b in archetype.beats if b in keep]

    total_w = sum(w for _, w in beats)
    exact = [(name, chapters * w / total_w) for name, w in beats]
    floors = [(name, int(v)) for name, v in exact]
    remainder = chapters - sum(v for _, v in floors)

    # 余数按小数部分从大到小补给
    order = sorted(range(len(exact)), key=lambda i: exact[i][1] - floors[i][1], reverse=True)
    counts = [v for _, v in floors]
    for i in order[:remainder]:
        counts[i] += 1

    # 保证每个保留下来的节拍至少 1 章：从最多的那个匀一章过去
    for i, c in enumerate(counts):
        if c == 0:
            donor = max(range(len(counts)), key=lambda j: counts[j])
            if counts[donor] > 1:
                counts[donor] -= 1
                counts[i] = 1

    out: list[str] = []
    for (name, _), c in zip(beats, counts):
        out.extend([name] * c)
    return out[:chapters]


def plan_arcs(volume_length: int, rng, recent: list[str]) -> list[tuple[Archetype, int]]:
    """把一卷切成若干弧，并为每个弧挑选不与近期重复的弧型。

    `recent` 是跨卷传递的最近弧型名列表（会被就地更新），用于执行
    「同一弧型在相邻 3 弧内不得重复」这条规范。
    """
    target = rng.choice([12, 13, 14, 15, 16])
    n_arcs = max(1, round(volume_length / target))

    # 均分再抖动，保持每弧 8–20 章
    base = volume_length // n_arcs
    lengths = [base] * n_arcs
    for i in range(volume_length - base * n_arcs):
        lengths[i] += 1
    for i in range(len(lengths) - 1):
        if lengths[i] > 10 and lengths[i + 1] < 18 and rng.random() < 0.5:
            shift = rng.choice([1, 2])
            lengths[i] -= shift
            lengths[i + 1] += shift

    plan: list[tuple[Archetype, int]] = []
    for length in lengths:
        pool = [a for a in ARCHETYPES if a.name not in recent[-3:]]
        pick = rng.choice(pool)
        recent.append(pick.name)
        plan.append((pick, length))
    return plan
