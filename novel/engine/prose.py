"""成稿层校验：字数、禁词、段落、章末钩子。

只检查 `manuscript/` 里已经写成正文的章节，不要求 1000 章全部落成。
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANUSCRIPT = ROOT / "manuscript"

#: 文风规范第 8 节：现代词一律不许进正文。
FORBIDDEN = ("系统", "数据", "能量", "概率", "精神力", "点击", "升级提示")

#: 汉字 + 中文标点。空格、换行、ASCII 标点不计入「字」。
CJK = re.compile(r"[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]")
HEADER = re.compile(r"^(#{1,6}\s|>\s)")


@dataclass
class ProseReport:
    path: Path
    chars: int
    paragraphs: int
    dialogue_chars: int
    issues: list[str]

    @property
    def ok(self) -> bool:
        return not self.issues


def extract_body(text: str) -> str:
    """去掉标题和引用元数据，留下正文。"""
    lines = []
    for line in text.splitlines():
        if HEADER.match(line):
            continue
        lines.append(line)
    return "\n".join(lines).strip()


def count_chars(body: str) -> int:
    return len(CJK.findall(body))


def dialogue_chars(body: str) -> int:
    """粗算对白字数：中文引号「“…”」之间的汉字。"""
    total = 0
    for m in re.finditer(r"“([^”]*)”", body):
        total += len(CJK.findall(m.group(1)))
    return total


def check_file(path: Path, lo: int = 2100, hi: int = 2900) -> ProseReport:
    text = path.read_text(encoding="utf-8")
    body = extract_body(text)
    chars = count_chars(body)
    paras = [p for p in re.split(r"\n\s*\n", body) if p.strip() and p.strip() != "---"]
    issues: list[str] = []

    if chars < lo:
        issues.append(f"字数 {chars}，低于下限 {lo}")
    if chars > hi:
        issues.append(f"字数 {chars}，高于上限 {hi}")

    for word in FORBIDDEN:
        if word in body:
            issues.append(f"禁词「{word}」")

    # 连续两段以「突然」开头
    starts = [p.strip() for p in paras]
    for a, b in zip(starts, starts[1:]):
        if a.startswith("突然") and b.startswith("突然"):
            issues.append("连续两段以「突然」开头")

    long_paras = [p for p in paras if p.count("\n") >= 5]
    if long_paras:
        issues.append(f"{len(long_paras)} 个段落超过 5 行")

    # 章末必须不是句号收束的总结腔——至少要有引号或破折号或未完成感
    last = paras[-1].strip() if paras else ""
    # 短句动作断章算钩子；只有长段总结腔才判失败
    if len(CJK.findall(last)) > 40 and last.endswith("了。") and "“" not in last:
        issues.append("章末像总结，不像钩子")

    return ProseReport(
        path=path,
        chars=chars,
        paragraphs=len(paras),
        dialogue_chars=dialogue_chars(body),
        issues=issues,
    )


def iter_manuscript() -> list[Path]:
    if not MANUSCRIPT.exists():
        return []
    return sorted(MANUSCRIPT.rglob("chapter-*.md"))


def check_all(lo: int = 2100, hi: int = 2900) -> list[ProseReport]:
    return [check_file(p, lo, hi) for p in iter_manuscript()]
