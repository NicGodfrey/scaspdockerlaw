"""连贯性与规范校验。

把 style-spec.md 中可机检的条款翻译成断言，跑在生成的大纲上。
每条规则返回违规列表；空列表表示通过。
"""

from __future__ import annotations

from dataclasses import dataclass

from .bible import Bible
from .outline import Chapter


@dataclass
class Violation:
    rule: str
    chapter: int | None
    detail: str

    def __str__(self) -> str:
        where = f"第{self.chapter}章" if self.chapter else "全书"
        return f"[{self.rule}] {where}: {self.detail}"


def check_coverage(bible: Bible, chapters: list[Chapter]) -> list[Violation]:
    """章号必须是 1..N 的连续整数，一章不多一章不少。"""
    out: list[Violation] = []
    if len(chapters) != bible.total_chapters:
        out.append(Violation("章数", None, f"应为 {bible.total_chapters} 章，实得 {len(chapters)} 章"))
    expected = list(range(1, len(chapters) + 1))
    actual = [c.number for c in chapters]
    if actual != expected:
        bad = next((a for a, e in zip(actual, expected) if a != e), None)
        out.append(Violation("章号", bad, "章号不连续"))
    return out


def check_stage_monotonic(chapters: list[Chapter]) -> list[Violation]:
    """境界只能升不能降（熔炉「道基」代价的暂时跌落不写进大纲主线）。"""
    out: list[Violation] = []
    for prev, cur in zip(chapters, chapters[1:]):
        if cur.stage < prev.stage:
            out.append(
                Violation("境界单调", cur.number, f"{prev.realm} → {cur.realm} 属于倒退")
            )
    return out


def check_unique_titles(chapters: list[Chapter]) -> list[Violation]:
    seen: dict[str, int] = {}
    out: list[Violation] = []
    for c in chapters:
        if c.title in seen:
            out.append(Violation("标题唯一", c.number, f"与第 {seen[c.title]} 章重名：{c.title}"))
        seen[c.title] = c.number
    return out


def check_title_length(chapters: list[Chapter]) -> list[Violation]:
    return [
        Violation("标题长度", c.number, f"「{c.title}」{len(c.title)} 字，超出 4–14 字")
        for c in chapters
        if not (4 <= len(c.title) <= 14)
    ]


def check_payoff_rhythm(chapters: list[Chapter], max_gap: int = 3) -> list[Violation]:
    """憋屈上限：不允许连续 `max_gap` 章毫无爽点。"""
    out: list[Violation] = []
    run = 0
    for c in chapters:
        run = run + 1 if c.payoff == 0 else 0
        if run >= max_gap:
            out.append(Violation("爽点节律", c.number, f"已连续 {run} 章无爽点"))
    return out


def check_big_payoff_per_arc(chapters: list[Chapter]) -> list[Violation]:
    """每弧至少一次大爽（高潮）。"""
    by_arc: dict[int, list[Chapter]] = {}
    for c in chapters:
        by_arc.setdefault(c.arc_index, []).append(c)
    return [
        Violation("弧高潮", cs[0].number, f"弧「{cs[0].arc_name}」没有大爽点")
        for cs in by_arc.values()
        if not any(c.payoff >= 2 for c in cs)
    ]


def check_hook_variety(chapters: list[Chapter]) -> list[Violation]:
    """同一类钩子不得连用三次。"""
    out: list[Violation] = []
    for i in range(2, len(chapters)):
        a, b, c = chapters[i - 2], chapters[i - 1], chapters[i]
        if a.hook == b.hook == c.hook:
            out.append(Violation("钩子多样", c.number, f"「{c.hook}」已连用三章"))
    return out


def check_crucible_discipline(chapters: list[Chapter]) -> list[Violation]:
    """熔炉不得连续三章救场。"""
    out: list[Violation] = []
    for i in range(2, len(chapters)):
        window = chapters[i - 2 : i + 1]
        if all(c.cost is not None for c in window):
            out.append(Violation("熔炉纪律", chapters[i].number, "熔炉已连续三章动用"))
    return out


def check_threads(bible: Bible, chapters: list[Chapter]) -> list[Violation]:
    """伏笔必须先埋后收、全部兑现，长线每 100 章至少回响一次。"""
    out: list[Violation] = []
    planted: dict[str, int] = {}
    paid: dict[str, int] = {}

    for c in chapters:
        for tid in c.plants:
            planted[tid] = c.number
        for tid in c.payoffs:
            if tid not in planted:
                out.append(Violation("伏笔顺序", c.number, f"{tid} 未埋先收"))
            paid[tid] = c.number

    for t in bible.threads:
        if t.id not in planted:
            out.append(Violation("伏笔登记", None, f"{t.id}「{t.name}」从未埋设"))
        if t.id not in paid:
            out.append(Violation("伏笔兑现", None, f"{t.id}「{t.name}」从未兑现"))

    # 回响间隔
    mentions: dict[str, list[int]] = {t.id: [] for t in bible.threads}
    for c in chapters:
        for tid in c.plants + c.payoffs + c.echoes:
            mentions[tid].append(c.number)

    for t in bible.threads:
        if t.scale != "long":
            continue
        pts = sorted(mentions[t.id])
        if not pts:
            continue
        for a, b in zip(pts, pts[1:]):
            if b - a > 100:
                out.append(
                    Violation("伏笔回响", b, f"{t.id}「{t.name}」沉寂了 {b - a} 章")
                )
    return out


def check_arc_length(chapters: list[Chapter], lo: int = 6, hi: int = 22) -> list[Violation]:
    by_arc: dict[int, list[Chapter]] = {}
    for c in chapters:
        by_arc.setdefault(c.arc_index, []).append(c)
    return [
        Violation("弧长度", cs[0].number, f"弧「{cs[0].arc_name}」{len(cs)} 章，超出 {lo}–{hi}")
        for cs in by_arc.values()
        if not (lo <= len(cs) <= hi)
    ]


def check_companions(bible: Bible, chapters: list[Chapter]) -> list[Violation]:
    """同伴一旦加入就不该消失。"""
    out: list[Violation] = []
    for c in chapters:
        expected = bible.companions_by(c.number)
        if c.companions != expected:
            out.append(Violation("同伴在场", c.number, f"应为 {expected}，实为 {c.companions}"))
    return out


ALL_CHECKS = (
    ("章节覆盖", lambda b, cs: check_coverage(b, cs)),
    ("境界单调", lambda b, cs: check_stage_monotonic(cs)),
    ("标题唯一", lambda b, cs: check_unique_titles(cs)),
    ("标题长度", lambda b, cs: check_title_length(cs)),
    ("爽点节律", lambda b, cs: check_payoff_rhythm(cs)),
    ("弧高潮", lambda b, cs: check_big_payoff_per_arc(cs)),
    ("钩子多样", lambda b, cs: check_hook_variety(cs)),
    ("熔炉纪律", lambda b, cs: check_crucible_discipline(cs)),
    ("伏笔账本", lambda b, cs: check_threads(b, cs)),
    ("弧长度", lambda b, cs: check_arc_length(cs)),
    ("同伴在场", lambda b, cs: check_companions(b, cs)),
)


def run_all(bible: Bible, chapters: list[Chapter]) -> dict[str, list[Violation]]:
    return {name: fn(bible, chapters) for name, fn in ALL_CHECKS}
