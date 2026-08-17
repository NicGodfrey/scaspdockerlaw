"""章节标题生成器。

约束：1000 章标题全局唯一、4–14 字、含具体名物或动作、贴合节拍情绪。

**类型化插槽**是关键。早期版本用一个混合实体池填所有模板，于是生成出
「初入苏家玉牌」「被打回熔名术」这类病句——因为"进入"要求地点，"打回"
也要求地点，而池子里混着人名、物件与功法。现在每个插槽显式声明它需要
哪一类实体：

    {P} 地点   {F} 人物   {I} 物件   {A} 功法
"""

from __future__ import annotations

#: 节拍 → 标题模板。插槽必须与所需实体类别匹配。
TEMPLATES: dict[str, tuple[str, ...]] = {
    "引入": (
        "初入{P}",
        "有人在{P}等他",
        "{P}的规矩",
        "他要的东西在{P}",
        "{P}开门",
        "一纸帖子送到{P}",
        "{P}之约",
        "先看清{F}",
        "{F}递来的帖子",
        "{I}现世",
        "冲着{I}来的",
        "{A}的传闻",
        "{F}下的帖",
    ),
    "摩擦": (
        "{F}不欢迎他",
        "{P}里的下马威",
        "被拦在{P}外",
        "他们让他跪",
        "{P}的价码",
        "一句轻慢",
        "{F}替他答了",
        "{F}说他不配",
        "{I}不给他碰",
        "第一次碰壁",
        "{A}压他一头",
        "{P}门前三步",
    ),
    "升级": (
        "{F}加码",
        "对面又来了一个",
        "赌注变成了命",
        "{F}动了真格",
        "三日之期",
        "他们请了{F}",
        "水比想的深",
        "{F}背后还有人",
        "局面失控",
        "退无可退",
        "{P}被围了",
        "{I}成了赌注",
        "{A}也压不住",
    ),
    "受挫": (
        "他输了这一场",
        "败于{F}",
        "血泼在{P}上",
        "一败涂地",
        "熔炉熔不动{A}",
        "代价来得太快",
        "被打回{P}",
        "这一拳他接不住",
        "跪下去的那一瞬",
        "{I}折断",
        "{A}破不开",
        "{F}只用了一招",
    ),
    "蓄力": (
        "熔了{I}",
        "他要一样东西",
        "三天时间够不够",
        "把{A}投进炉里",
        "拿寿元换",
        "深夜的{P}",
        "算清每一笔",
        "他在等一个时辰",
        "借{I}一用",
        "先断自己一臂",
        "{P}外的三日",
        "为{F}备一份礼",
    ),
    "顿悟": (
        "原来{A}是这么用的",
        "他想通了{A}",
        "炉火第一次亮",
        "{A}在他掌心成形",
        "第二种解法",
        "他改了{A}",
        "一夜之间",
        "炉身裂开一道纹",
        "他终于看懂了",
        "把{I}拆开重铸",
        "{I}另有用处",
        "{A}原本不该这么练",
    ),
    "反转": (
        "他早就等在{P}",
        "轮到你们了",
        "{P}换了主人",
        "刀口调了个头",
        "他们看错了一件事",
        "{A}反噬",
        "原来局是他布的",
        "现在谁跪",
        "{P}上的血不是他的",
        "这才是第一招",
        "{I}是他放的",
        "{F}才是那枚棋子",
    ),
    "高潮": (
        "一炉焚{P}",
        "斩{F}",
        "{P}塌了",
        "以下犯上",
        "越两重杀{F}",
        "一人一炉",
        "焚尽{F}",
        "他站着，{F}倒着",
        "此战定名",
        "{A}尽碎",
        "{I}认主",
        "{P}之巅一战",
    ),
    "收束": (
        "清账",
        "{P}易主",
        "把名字刻上{I}",
        "他收了{I}",
        "该走的都走了",
        "{P}之后",
        "分完这一笔",
        "留一个活口",
        "{I}归他",
        "旧账清了",
        "{F}的头颅",
        "{A}换了主人",
    ),
    "余波": (
        "{P}震动",
        "消息传到{P}",
        "有人在打听他",
        "{P}的回信",
        "更远处的目光",
        "他忘了一件事",
        "{I}上添了一笔",
        "夜里的脚步声",
        "下一站{P}",
        "炉中又少了一分",
        "{F}的名字被划掉",
        "{A}传了出去",
    ),
}

SLOTS = ("P", "F", "I", "A")

#: 唯一性兜底：读起来仍自然的后缀
SUFFIX = ("·上", "·下", "之夜", "一战", "落幕", "余烬", "旧事", "再临", "之外", "收梢")


def _rotate(seq: list, k: int) -> list:
    if not seq:
        return seq
    k %= len(seq)
    return seq[k:] + seq[:k]


#: 同一模板在多少章之内不得复用。相邻章出现「被打回甲」「被打回乙」
#: 会让读者一眼看出标题是套出来的。
TEMPLATE_COOLDOWN = 8

#: 优先采用的标题长度上限；放不下时再放宽到 HARD_MAX
SOFT_MAX = 10
HARD_MAX = 14
MIN_LEN = 4


class TitleForge:
    """在整本书范围内生成互不重复、且相邻不撞句式的标题。"""

    def __init__(self, rng) -> None:
        self.rng = rng
        self.used: set[str] = set()
        self._recent_tpls: list[str] = []

    @staticmethod
    def _fill(tpl: str, pools: dict[str, list[str]], offset: int) -> list[str]:
        """把一个模板展开成所有合法填充结果（按 offset 轮转以求多样）。"""
        slot = next((s for s in SLOTS if "{" + s + "}" in tpl), None)
        if slot is None:
            return [tpl]
        pool = pools.get(slot) or []
        if not pool:
            return []
        return [tpl.replace("{" + slot + "}", e) for e in _rotate(list(pool), offset)]

    def _note(self, tpl: str) -> None:
        self._recent_tpls.append(tpl)
        del self._recent_tpls[:-TEMPLATE_COOLDOWN]

    def _try(
        self,
        tpls: list[str],
        pools: dict[str, list[str]],
        offset: int,
        max_len: int,
        allow_recent: bool,
    ) -> str | None:
        cooling = set(self._recent_tpls)
        for tpl in tpls:
            if not allow_recent and tpl in cooling:
                continue
            for cand in self._fill(tpl, pools, offset):
                if MIN_LEN <= len(cand) <= max_len and cand not in self.used:
                    self.used.add(cand)
                    self._note(tpl)
                    return cand
        return None

    def make(self, beat: str, pools: dict[str, list[str]], offset: int = 0) -> str:
        own = _rotate(list(TEMPLATES.get(beat, TEMPLATES["引入"])), offset)

        # 依次放宽：短标题 + 避开近期句式 → 允许长标题 → 允许复用句式
        for max_len in (SOFT_MAX, HARD_MAX):
            for allow_recent in (False, True):
                hit = self._try(own, pools, offset, max_len, allow_recent)
                if hit:
                    return hit

        # 跨节拍借用模板
        for max_len in (SOFT_MAX, HARD_MAX):
            for other, tpls in TEMPLATES.items():
                if other == beat:
                    continue
                hit = self._try(_rotate(list(tpls), offset), pools, offset, max_len, True)
                if hit:
                    return hit

        # 加自然后缀
        for tpl in own:
            for cand in self._fill(tpl, pools, offset):
                for suf in _rotate(list(SUFFIX), offset):
                    alt = f"{cand}{suf}"
                    if MIN_LEN <= len(alt) <= HARD_MAX and alt not in self.used:
                        self.used.add(alt)
                        self._note(tpl)
                        return alt

        raise RuntimeError(f"第 {offset} 处标题池耗尽（节拍 {beat}）——请扩充卷内实体池")

    def reserve(self, title: str) -> str:
        """登记一个手工指定的标题（用于关键章覆盖）。"""
        if title in self.used:
            raise ValueError(f"标题「{title}」重复")
        self.used.add(title)
        return title
