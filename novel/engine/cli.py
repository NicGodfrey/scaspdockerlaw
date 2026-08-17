"""命令行入口。

用法：
    python -m novel.engine.cli build          # 生成大纲（JSON + Markdown）
    python -m novel.engine.cli check          # 跑全部规范校验
    python -m novel.engine.cli card 42        # 打印第 42 章写作卡
    python -m novel.engine.cli stats          # 统计概览
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from .bible import Bible
from .continuity import run_all
from .outline import build
from .render import render_chapter_card, render_outline_md

ROOT = Path(__file__).resolve().parent.parent
OUTLINE_DIR = ROOT / "outline"


def cmd_build(args) -> int:
    bible = Bible.load()
    chapters, arcs = build(bible)
    OUTLINE_DIR.mkdir(parents=True, exist_ok=True)

    payload = {
        "title": bible.title,
        "total": len(chapters),
        "arcs": [
            {
                "index": a.index,
                "name": a.name,
                "archetype": a.archetype,
                "volume": a.volume,
                "start": a.start,
                "end": a.end,
                "summary": a.summary,
            }
            for a in arcs
        ],
        "chapters": [c.to_dict() for c in chapters],
    }
    (OUTLINE_DIR / "outline.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (OUTLINE_DIR / "outline.md").write_text(
        render_outline_md(bible, chapters, arcs), encoding="utf-8"
    )
    print(f"已生成 {len(chapters)} 章 / {len(arcs)} 弧")
    print(f"  → {OUTLINE_DIR / 'outline.json'}")
    print(f"  → {OUTLINE_DIR / 'outline.md'}")
    return 0


def cmd_check(args) -> int:
    bible = Bible.load()
    chapters, _ = build(bible)
    results = run_all(bible, chapters)

    total = 0
    for name, violations in results.items():
        if violations:
            total += len(violations)
            print(f"✗ {name}：{len(violations)} 处")
            for v in violations[:5]:
                print(f"    {v}")
            if len(violations) > 5:
                print(f"    …… 另有 {len(violations) - 5} 处")
        else:
            print(f"✓ {name}")

    print()
    print("全部校验通过" if total == 0 else f"共 {total} 处违规")
    return 0 if total == 0 else 1


def cmd_card(args) -> int:
    bible = Bible.load()
    chapters, _ = build(bible)
    if not (1 <= args.chapter <= len(chapters)):
        print(f"章号需在 1–{len(chapters)} 之间", file=sys.stderr)
        return 2
    print(render_chapter_card(bible, chapters[args.chapter - 1]))
    return 0


def cmd_stats(args) -> int:
    bible = Bible.load()
    chapters, arcs = build(bible)

    print(f"《{bible.title}》")
    print(f"  章数        {len(chapters)}")
    print(f"  卷数        {len(bible.volumes)}")
    print(f"  弧数        {len(arcs)}")
    print(f"  境界阶梯    {bible.ladder_size} 阶（{bible.realms[0].name} → {bible.realms[-1].name}）")
    print(f"  标题唯一    {len({c.title for c in chapters})} / {len(chapters)}")
    print(f"  突破章      {sum(1 for c in chapters if c.breakthrough)}")
    print(f"  大爽章      {sum(1 for c in chapters if c.payoff == 2)}")
    print(f"  中爽章      {sum(1 for c in chapters if c.payoff == 1)}")
    print(f"  动炉章      {sum(1 for c in chapters if c.cost)}")
    print(f"  伏笔        {len(bible.threads)} 条，全部登记在册")

    print("\n  弧型分布：")
    dist: dict[str, int] = {}
    for a in arcs:
        dist[a.archetype] = dist.get(a.archetype, 0) + 1
    for k, v in sorted(dist.items(), key=lambda kv: -kv[1]):
        print(f"    {k:　<6} {v:>3} 弧")

    est = len(chapters) * 2400
    print(f"\n  预估全书字数 {est:,} 字（按每章 2400 字）")
    return 0


def cmd_prose(args) -> int:
    from .prose import check_all

    reports = check_all()
    if not reports:
        print("manuscript/ 下还没有 chapter-*.md")
        return 2
    fails = 0
    for r in reports:
        ratio = r.dialogue_chars / r.chars if r.chars else 0
        mark = "✓" if r.ok else "✗"
        print(f"{mark} {r.path.name}  字={r.chars}  对白={ratio:.0%}")
        for issue in r.issues:
            print(f"    {issue}")
            fails += 1
    print()
    print("成稿校验通过" if fails == 0 else f"共 {fails} 处问题")
    return 0 if fails == 0 else 1


def cmd_cards(args) -> int:
    bible = Bible.load()
    chapters, _ = build(bible)
    out = OUTLINE_DIR / "cards"
    out.mkdir(parents=True, exist_ok=True)
    for c in chapters:
        path = out / f"chapter-{c.number:04d}.md"
        path.write_text(render_chapter_card(bible, c) + "\n", encoding="utf-8")
    print(f"已写出 {len(chapters)} 张写作卡 → {out}")
    return 0


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="novel", description="《万古熔炉》大纲引擎")
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("build", help="生成大纲").set_defaults(fn=cmd_build)
    sub.add_parser("check", help="规范校验").set_defaults(fn=cmd_check)
    sub.add_parser("stats", help="统计概览").set_defaults(fn=cmd_stats)
    sub.add_parser("prose", help="校验已写成的正文").set_defaults(fn=cmd_prose)
    sub.add_parser("cards", help="写出全部 1000 张写作卡").set_defaults(fn=cmd_cards)

    c = sub.add_parser("card", help="打印单章写作卡")
    c.add_argument("chapter", type=int)
    c.set_defaults(fn=cmd_card)

    args = p.parse_args(argv)
    return args.fn(args)


if __name__ == "__main__":
    raise SystemExit(main())
