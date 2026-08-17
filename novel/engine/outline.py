"""1000 章大纲生成器。

给定圣经数据，产出一条章节序列，每章带：所属卷/弧、节拍、标题、看点、
爽点等级、断章钩子、境界状态、在场同伴、伏笔埋收。

生成是**确定性**的（固定随机种子），因此可以对输出写断言测试。
"""

from __future__ import annotations

import random
from dataclasses import dataclass, asdict

from .arcs import BEAT_PAYOFF, Archetype, expand_beats, plan_arcs
from .bible import Bible
from .titles import TitleForge

SEED = 20260817


@dataclass
class Chapter:
    number: int
    volume: int
    volume_name: str
    arc_index: int
    arc_name: str
    arc_type: str
    beat: str
    title: str
    synopsis: str
    payoff: int          # 0 小爽 / 1 中爽 / 2 大爽
    hook: str
    stage: int
    realm: str
    breakthrough: bool
    cost: str | None     # 本章熔炉代价，None 表示未动用熔炉
    companions: list[str]
    plants: list[str]
    payoffs: list[str]
    echoes: list[str]

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass
class Arc:
    index: int
    name: str
    archetype: str
    volume: int
    start: int
    end: int
    summary: str

    @property
    def length(self) -> int:
        return self.end - self.start + 1


def _synopsis(beat: str, arc: Archetype, vol, entity: str, stage_name: str) -> str:
    """给每章一句可执行的看点说明。"""
    table = {
        "引入": f"在{entity}立下本弧的目标：{arc.summary}。交代局势与谁在挡路。",
        "摩擦": f"第一次实打实碰壁。对手用{entity}把「你不配」这句话说出口。",
        "升级": f"对方加码——{entity}被拖进局中，赌注从面子变成性命。",
        "受挫": f"苏烬输一场。伤在身上，账记在心里；{entity}成为他必须跨过的坎。",
        "蓄力": f"付代价换筹码：把{entity}相关的所悟投进熔炉，换一件能翻盘的东西。",
        "顿悟": f"想通{entity}的关窍，解法成形。此处必须回收前文至少一处伏笔。",
        "反转": f"局势翻转。原来他一直在等这一刻，{entity}成了反咬对手的牙。",
        "高潮": f"本弧最大爽点：以{stage_name}之身越阶强杀，{entity}见证结局。",
        "收束": f"清算战果，{entity}的归属尘埃落定，旁观者重新估价这个名字。",
        "余波": f"格局变化向外扩散，{entity}之外有更远的目光落过来，接引下一弧。",
    }
    return table.get(beat, arc.summary)


def _arc_name(archetype: Archetype, vol, entity: str) -> str:
    return f"{vol.name}·{archetype.name}（{entity}）"


#: 关键章的手写标题。模板生成器不该负责开篇、卷末与大结局这类
#: 承担特殊叙事功能的章节。
TITLE_OVERRIDES: dict[int, str] = {
    1: "苏家不要的那个",
    2: "一纸退婚书",
    3: "炉里有个声音",
    68: "云篆城的最后一夜",
    140: "东荒榜第一",
    215: "器道归他",
    292: "冰渊之下的婚约",
    368: "天穹为何会裂",
    448: "父亲的第二封信",
    522: "他忘了母亲的脸",
    592: "规则也能熔",
    660: "妖庭叩首",
    730: "熔炉为何选中我",
    796: "四圣分道",
    860: "站上那道伤口",
    915: "雷莽的锤留在了残阳关",
    965: "第一次天穹裂",
    999: "他把熔炉投进了熔炉",
    1000: "铁匠铺的少年捡到一枚铜片",
}


def build(bible: Bible, seed: int = SEED) -> tuple[list[Chapter], list[Arc]]:
    rng = random.Random(seed)
    forge = TitleForge(rng)

    chapters: list[Chapter] = []
    arcs: list[Arc] = []
    recent_types: list[str] = []
    hook_history: list[str] = []
    arc_counter = 0

    # 伏笔「回响」调度：长线伏笔每 <=100 章提一次
    last_echo: dict[str, int] = {t.id: t.plant for t in bible.threads}

    for vol in bible.volumes:
        plan = plan_arcs(vol.length, rng, recent_types)
        cursor = vol.start

        # 卷内实体池：按弧型 focus 取用，保证标题贴合当卷舞台
        pools = {
            "places": list(vol.places),
            "foes": list(vol.foes),
            "items": list(vol.items),
            "arts": list(vol.arts),
        }
        # 标题插槽用的类型化池——混用会生成「初入某玉牌」这种病句
        slot_pools = {
            "P": list(vol.places),
            "F": list(vol.foes),
            "I": list(vol.items),
            "A": list(vol.arts),
        }
        all_entities = vol.places + vol.foes + vol.items + vol.arts

        for arc_pos, (archetype, length) in enumerate(plan):
            arc_counter += 1
            focus_pool = pools[archetype.focus] or all_entities
            arc_entity = focus_pool[(arc_counter - 1) % len(focus_pool)]

            arc = Arc(
                index=arc_counter,
                name=_arc_name(archetype, vol, arc_entity),
                archetype=archetype.name,
                volume=vol.index,
                start=cursor,
                end=cursor + length - 1,
                summary=archetype.summary,
            )
            arcs.append(arc)

            beats = expand_beats(archetype, length)

            # 全书最后一弧必须落地：高潮之后要有收束与余波，
            # 否则大结局会停在一记没打完的招上。
            is_final_arc = vol is bible.volumes[-1] and arc_pos == len(plan) - 1
            if is_final_arc and len(beats) >= 3:
                beats[-2:] = ["高潮", "余波"]

            for i, beat in enumerate(beats):
                n = cursor + i

                # ---- 境界：卷内线性插值，弧高潮处允许提前一步 ----
                span = vol.stage_end - vol.stage_start
                progress = (n - vol.start) / max(1, vol.length - 1)
                stage = vol.stage_start + int(round(span * progress))
                if beat == "高潮":
                    stage = min(stage + 1, vol.stage_end)
                stage = max(stage, chapters[-1].stage if chapters else 0)
                breakthrough = bool(chapters) and stage > chapters[-1].stage

                # ---- 爽点等级 + 憋屈上限（连续 2 章无爽必须兑现）----
                payoff = BEAT_PAYOFF[beat]
                if payoff == 0 and len(chapters) >= 2:
                    if chapters[-1].payoff == 0 and chapters[-2].payoff == 0:
                        payoff = 1

                # ---- 钩子：轮换，同类不连用三次 ----
                hook = _pick_hook(bible.hook_types, hook_history, beat, rng)
                hook_history.append(hook)

                # ---- 熔炉代价：蓄力/顿悟/高潮章才动炉，且不连用三章 ----
                cost = None
                if beat in ("蓄力", "顿悟", "高潮"):
                    recent_cost = [c.cost is not None for c in chapters[-2:]]
                    if not (len(recent_cost) == 2 and all(recent_cost)):
                        cost = bible.costs[(n + vol.index) % len(bible.costs)]

                entity = _pick_entity(all_entities, n, beat)
                stage_name = bible.stage_name(stage)

                if n in TITLE_OVERRIDES:
                    title = forge.reserve(TITLE_OVERRIDES[n])
                else:
                    title = forge.make(beat, slot_pools, offset=n)

                plants = [t.id for t in bible.threads_by_plant.get(n, [])]
                pays = [t.id for t in bible.threads_by_payoff.get(n, [])]

                # ---- 长线伏笔回响 ----
                echoes: list[str] = []
                for t in bible.open_threads_at(n):
                    if t.scale == "long" and n - last_echo[t.id] >= 100:
                        echoes.append(t.id)
                        last_echo[t.id] = n
                for tid in plants + pays:
                    last_echo[tid] = n

                chapters.append(
                    Chapter(
                        number=n,
                        volume=vol.index,
                        volume_name=vol.name,
                        arc_index=arc.index,
                        arc_name=arc.name,
                        arc_type=archetype.name,
                        beat=beat,
                        title=title,
                        synopsis=_synopsis(beat, archetype, vol, entity, stage_name),
                        payoff=payoff,
                        hook=hook,
                        stage=stage,
                        realm=stage_name,
                        breakthrough=breakthrough,
                        cost=cost,
                        companions=bible.companions_by(n),
                        plants=plants,
                        payoffs=pays,
                        echoes=echoes,
                    )
                )

            cursor += length

    return chapters, arcs


def _pick_hook(hook_types: list[str], history: list[str], beat: str, rng) -> str:
    banned = set()
    if len(history) >= 2 and history[-1] == history[-2]:
        banned.add(history[-1])

    preferred = {
        "受挫": "强敌降临",
        "升级": "倒计时",
        "顿悟": "情报炸弹",
        "高潮": "未竟一招",
        "余波": "反转伏笔",
        "蓄力": "两难抉择",
    }.get(beat)

    if preferred and preferred not in banned:
        return preferred
    pool = [h for h in hook_types if h not in banned] or hook_types
    return rng.choice(pool)


def _pick_entity(entities: list[str], n: int, beat: str) -> str:
    # 用章号 + 节拍名做偏移，避免同一实体在相邻章反复出现
    offset = n * 7 + len(beat) * 3
    return entities[offset % len(entities)]
