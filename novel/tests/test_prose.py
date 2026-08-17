"""成稿层校验：已写成的章节必须满足文风规范的硬指标。"""

from __future__ import annotations

import unittest
from pathlib import Path

from novel.engine.prose import check_all, check_file, extract_body


MANUSCRIPT = Path(__file__).resolve().parents[1] / "manuscript"


class TestOpeningArcExists(unittest.TestCase):
    def test_chapters_1_to_11_present(self) -> None:
        for n in range(1, 12):
            path = MANUSCRIPT / "volume-01" / f"chapter-{n:04d}.md"
            self.assertTrue(path.exists(), f"缺 {path.name}")

    def test_titles_match_overrides(self) -> None:
        from novel.engine.outline import TITLE_OVERRIDES

        for n, title in TITLE_OVERRIDES.items():
            if n > 11:
                continue
            text = (MANUSCRIPT / "volume-01" / f"chapter-{n:04d}.md").read_text(encoding="utf-8")
            first = text.splitlines()[0]
            self.assertIn(title, first, f"第 {n} 章标题应含「{title}」")


class TestProseSpec(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.reports = check_all()

    def test_has_manuscript(self) -> None:
        self.assertTrue(self.reports, "还没有正文")

    def test_every_chapter_passes(self) -> None:
        bad = {r.path.name: r.issues for r in self.reports if not r.ok}
        self.assertEqual(bad, {}, f"成稿违规：{bad}")

    def test_no_forbidden_words_in_body(self) -> None:
        for r in self.reports:
            body = extract_body(r.path.read_text(encoding="utf-8"))
            for word in ("系统", "数据", "能量", "概率", "精神力"):
                self.assertNotIn(word, body, f"{r.path.name} 含禁词 {word}")

    def test_checker_catches_short_file(self) -> None:
        import tempfile

        with tempfile.NamedTemporaryFile("w", suffix=".md", delete=False, encoding="utf-8") as f:
            f.write("# 测试\n\n太短了。\n")
            path = Path(f.name)
        try:
            report = check_file(path)
            self.assertFalse(report.ok)
            self.assertTrue(any("低于下限" in i for i in report.issues))
        finally:
            path.unlink()


if __name__ == "__main__":
    unittest.main()
