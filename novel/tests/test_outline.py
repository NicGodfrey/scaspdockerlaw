"""大纲生成器的结构性断言。"""

from __future__ import annotations

import re
import unittest

from novel.engine.arcs import ARCHETYPES, expand_beats
from novel.engine.bible import Bible
from novel.engine.outline import TITLE_OVERRIDES, build


class TestBible(unittest.TestCase):
    def setUp(self) -> None:
        self.bible = Bible.load()

    def test_loads_and_validates(self) -> None:
        self.assertEqual(self.bible.total_chapters, 1000)
        self.assertEqual(len(self.bible.volumes), 15)

    def test_ladder_size(self) -> None:
        # 10 个九重境界 + 3 个三重境界 + 2 个单层境界
        self.assertEqual(self.bible.ladder_size, 10 * 9 + 3 * 3 + 2)

    def test_stage_names(self) -> None:
        self.assertEqual(self.bible.stage_name(0), "淬体境一重")
        self.assertEqual(self.bible.stage_name(8), "淬体境九重")
        self.assertEqual(self.bible.stage_name(9), "开脉境一重")
        self.assertEqual(self.bible.stage_name(self.bible.ladder_size - 1), "万古境")

    def test_volumes_cover_every_chapter(self) -> None:
        for n in range(1, self.bible.total_chapters + 1):
            self.assertIsNotNone(self.bible.volume_of(n))

    def test_companions_are_cumulative(self) -> None:
        self.assertEqual(self.bible.companions_by(1), [])
        self.assertIn("小九", self.bible.companions_by(3))
        self.assertIn("雷莽", self.bible.companions_by(11))
        # 一旦加入就不再离队
        early = set(self.bible.companions_by(300))
        late = set(self.bible.companions_by(900))
        self.assertTrue(early.issubset(late))


class TestBeatExpansion(unittest.TestCase):
    def test_exact_chapter_count(self) -> None:
        for arc in ARCHETYPES:
            for n in range(1, 25):
                self.assertEqual(len(expand_beats(arc, n)), n, f"{arc.name} @ {n}")

    def test_beats_are_known_tags(self) -> None:
        for arc in ARCHETYPES:
            for beat in expand_beats(arc, 15):
                self.assertIn(beat, [b for b, _ in arc.beats])

    def test_zero_chapters(self) -> None:
        self.assertEqual(expand_beats(ARCHETYPES[0], 0), [])


class TestOutline(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.bible = Bible.load()
        cls.chapters, cls.arcs = build(cls.bible)

    def test_chapter_count(self) -> None:
        self.assertEqual(len(self.chapters), 1000)

    def test_chapter_numbers_contiguous(self) -> None:
        self.assertEqual([c.number for c in self.chapters], list(range(1, 1001)))

    def test_titles_unique(self) -> None:
        titles = [c.title for c in self.chapters]
        self.assertEqual(len(set(titles)), len(titles))

    def test_no_unfilled_slots(self) -> None:
        """标题里不能残留 {P}/{F}/{I}/{A} 这类未替换的插槽。"""
        for c in self.chapters:
            self.assertIsNone(
                re.search(r"[{}]", c.title), f"第 {c.number} 章标题残留插槽：{c.title}"
            )

    def test_titles_have_no_ascii(self) -> None:
        """中文标题里混入 ASCII 通常是模板打字错误。"""
        for c in self.chapters:
            self.assertIsNone(
                re.search(r"[A-Za-z]", c.title), f"第 {c.number} 章标题含拉丁字母：{c.title}"
            )

    def test_overrides_applied(self) -> None:
        by_num = {c.number: c for c in self.chapters}
        for n, title in TITLE_OVERRIDES.items():
            self.assertEqual(by_num[n].title, title)

    def test_adjacent_titles_differ_in_shape(self) -> None:
        """相邻章不得使用同一句式（用去掉实体后的骨架近似判断）。"""
        def skeleton(t: str) -> str:
            # 把连续的非标点片段折叠，保留句式尾部特征
            return t[-3:]

        for a, b in zip(self.chapters, self.chapters[1:]):
            if len(a.title) > 4 and len(b.title) > 4:
                self.assertFalse(
                    skeleton(a.title) == skeleton(b.title) and a.beat == b.beat,
                    f"第 {a.number}/{b.number} 章句式雷同：{a.title} / {b.title}",
                )

    def test_stage_monotonic(self) -> None:
        for a, b in zip(self.chapters, self.chapters[1:]):
            self.assertGreaterEqual(b.stage, a.stage)

    def test_stage_endpoints(self) -> None:
        self.assertEqual(self.chapters[0].realm, "淬体境一重")
        self.assertEqual(self.chapters[-1].realm, "万古境")

    def test_volume_stage_bounds(self) -> None:
        """每章境界必须落在其所属卷声明的跨度内。"""
        for c in self.chapters:
            vol = self.bible.volume_of(c.number)
            self.assertGreaterEqual(c.stage, vol.stage_start)
            self.assertLessEqual(c.stage, vol.stage_end)

    def test_arcs_partition_the_book(self) -> None:
        covered: list[int] = []
        for arc in self.arcs:
            self.assertLessEqual(arc.start, arc.end)
            covered.extend(range(arc.start, arc.end + 1))
        self.assertEqual(sorted(covered), list(range(1, 1001)))

    def test_arc_types_not_repeated_within_three(self) -> None:
        types = [a.archetype for a in self.arcs]
        for i in range(len(types)):
            window = types[max(0, i - 3) : i]
            self.assertNotIn(types[i], window, f"弧 {i + 1} 的弧型与近三弧重复")

    def test_book_ends_on_resolution(self) -> None:
        self.assertEqual(self.chapters[-1].beat, "余波")
        self.assertEqual(self.chapters[-2].beat, "高潮")

    def test_deterministic(self) -> None:
        again, _ = build(self.bible)
        self.assertEqual([c.title for c in again], [c.title for c in self.chapters])

    def test_every_volume_has_chapters(self) -> None:
        for vol in self.bible.volumes:
            got = [c for c in self.chapters if c.volume == vol.index]
            self.assertEqual(len(got), vol.length)


if __name__ == "__main__":
    unittest.main()
