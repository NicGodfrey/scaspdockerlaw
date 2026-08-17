"""把大纲渲染成人类可读的 Markdown，以及单章写作卡。"""

from __future__ import annotations

from .bible import Bible
from .outline import Arc, Chapter

# 0 是铺垫/憋屈，不是小爽。小爽是写作层每章都要给的，大纲层只标中/大。
PAYOFF_LABEL = {0: "铺垫", 1: "中爽", 2: "大爽"}


def render_outline_md(bible: Bible, chapters: list[Chapter], arcs: list[Arc]) -> str:
    lines: list[str] = [
        f"# 《{bible.title}》全书大纲（{len(chapters)} 章）",
        "",
        "> 本文件由 `engine/outline.py` 生成，请勿手改。",
        f"> 修改 `data/world.json` 后运行 `python -m novel.engine.cli build` 重新生成。",
        "",
    ]

    arcs_by_vol: dict[int, list[Arc]] = {}
    for a in arcs:
        arcs_by_vol.setdefault(a.volume, []).append(a)

    chapters_by_arc: dict[int, list[Chapter]] = {}
    for c in chapters:
        chapters_by_arc.setdefault(c.arc_index, []).append(c)

    for vol in bible.volumes:
        vol_chs = [c for c in chapters if c.volume == vol.index]
        lines += [
            f"## 第{_cn(vol.index)}卷 · {vol.name}（第 {vol.start}–{vol.end} 章）",
            "",
            f"- **舞台**：{vol.arena}",
            f"- **主题**：{vol.theme}",
            f"- **境界跨度**：{bible.stage_name(vol.stage_start)} → {bible.stage_name(vol.stage_end)}",
            f"- **卷末转折**：{vol.turn}",
            f"- **弧数**：{len(arcs_by_vol.get(vol.index, []))} 弧 / {len(vol_chs)} 章",
            "",
        ]

        for arc in arcs_by_vol.get(vol.index, []):
            lines += [
                f"### 弧 {arc.index}：{arc.name}　`{arc.archetype}`　第 {arc.start}–{arc.end} 章",
                "",
                f"*{arc.summary}*",
                "",
                "| 章 | 标题 | 节拍 | 爽点 | 境界 | 钩子 | 看点 |",
                "|---|---|---|---|---|---|---|",
            ]
            for c in chapters_by_arc.get(arc.index, []):
                mark = "★" if c.breakthrough else ""
                lines.append(
                    f"| {c.number} | {c.title} | {c.beat} | {PAYOFF_LABEL[c.payoff]} | "
                    f"{c.realm}{mark} | {c.hook} | {c.synopsis} |"
                )
            lines.append("")

    return "\n".join(lines)


def render_chapter_card(bible: Bible, c: Chapter) -> str:
    """单章写作卡：把该章所有约束摊平，供写作时对照。"""
    thread_names = {t.id: t.name for t in bible.threads}
    plants = "、".join(f"{t}（{thread_names[t]}）" for t in c.plants) or "无"
    pays = "、".join(f"{t}（{thread_names[t]}）" for t in c.payoffs) or "无"
    echoes = "、".join(f"{t}（{thread_names[t]}）" for t in c.echoes) or "无"
    open_threads = "、".join(t.name for t in bible.open_threads_at(c.number)) or "无"

    return "\n".join(
        [
            f"# 第 {c.number} 章　{c.title}",
            "",
            f"- **卷**：第{_cn(c.volume)}卷·{c.volume_name}",
            f"- **弧**：{c.arc_name}（{c.arc_type}）",
            f"- **节拍**：{c.beat}",
            f"- **爽点等级**：{PAYOFF_LABEL[c.payoff]}",
            f"- **境界**：{c.realm}" + ("　**（本章突破）**" if c.breakthrough else ""),
            f"- **熔炉代价**：{c.cost or '本章不动炉'}",
            f"- **在场同伴**：{'、'.join(c.companions) or '无'}",
            f"- **断章钩子**：{c.hook}",
            "",
            "## 本章看点",
            "",
            c.synopsis,
            "",
            "## 伏笔账本",
            "",
            f"- 埋设：{plants}",
            f"- 兑现：{pays}",
            f"- 回响：{echoes}",
            f"- 当前未结：{open_threads}",
            "",
            "## 四段式配比（目标 2400 字）",
            "",
            "| 段 | 目标字数 | 任务 |",
            "|---|---|---|",
            "| 承压 | ~500 | 接住上章钩子，重建现场，不超过 150 字复述前情 |",
            "| 加压 | ~700 | 把压力推到具体、可计时、可致命 |",
            "| 转机 | ~700 | 有伏笔、有代价的解法落地——本章爽点核心 |",
            "| 悬停 | ~500 | 余波扩散 + 第三方反应，在新问题出现时断章 |",
            "",
            "## 成稿自检",
            "",
            "- [ ] 2100–2900 字",
            "- [ ] 打脸三拍齐全（轻视原话 / 快速翻转 / 围观失语）",
            "- [ ] 解法有伏笔、有代价",
            f"- [ ] 章末钩子为「{c.hook}」",
            "- [ ] 无现代词汇、无形容词堆砌",
            "- [ ] 境界与同伴与本卡一致",
        ]
    )


_CN = "零一二三四五六七八九十"


def _cn(n: int) -> str:
    if n <= 10:
        return _CN[n]
    if n < 20:
        return "十" + _CN[n % 10]
    return _CN[n // 10] + "十" + (_CN[n % 10] if n % 10 else "")
