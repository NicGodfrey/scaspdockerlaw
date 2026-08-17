"""把 style-spec.md 的可机检条款作为测试固化下来。"""

from __future__ import annotations

import unittest

from novel.engine import continuity as C
from novel.engine.bible import Bible, BibleError
from novel.engine.outline import Chapter, build


def _chapter(n: int, **kw) -> Chapter:
    base = dict(
        number=n,
        volume=1,
        volume_name="残炉",
        arc_index=1,
        arc_name="残炉·入城立威（云篆城）",
        arc_type="入城立威",
        beat="引入",
        title=f"测试标题{n}",
        synopsis="测试",
        payoff=1,
        hook="强敌降临",
        stage=0,
        realm="淬体境一重",
        breakthrough=False,
        cost=None,
        companions=[],
        plants=[],
        payoffs=[],
        echoes=[],
    )
    base.update(kw)
    return Chapter(**base)


class TestRulesCatchViolations(unittest.TestCase):
    """每条规则都要能抓到人为构造的违规，否则规则形同虚设。"""

    def test_catches_stage_regression(self) -> None:
        chs = [_chapter(1, stage=5), _chapter(2, stage=3)]
        self.assertTrue(C.check_stage_monotonic(chs))

    def test_catches_duplicate_titles(self) -> None:
        chs = [_chapter(1, title="同名"), _chapter(2, title="同名")]
        self.assertTrue(C.check_unique_titles(chs))

    def test_catches_short_title(self) -> None:
        self.assertTrue(C.check_title_length([_chapter(1, title="短")]))

    def test_catches_payoff_drought(self) -> None:
        chs = [_chapter(i, payoff=0) for i in range(1, 5)]
        self.assertTrue(C.check_payoff_rhythm(chs))

    def test_accepts_healthy_payoff_rhythm(self) -> None:
        chs = [_chapter(i, payoff=0 if i % 3 else 2) for i in range(1, 20)]
        self.assertFalse(C.check_payoff_rhythm(chs))

    def test_catches_arc_without_climax(self) -> None:
        chs = [_chapter(i, payoff=0 if i == 1 else 1) for i in range(1, 6)]
        self.assertTrue(C.check_big_payoff_per_arc(chs))

    def test_catches_hook_triple(self) -> None:
        chs = [_chapter(i, hook="倒计时") for i in range(1, 4)]
        self.assertTrue(C.check_hook_variety(chs))

    def test_catches_crucible_overuse(self) -> None:
        chs = [_chapter(i, cost="寿元") for i in range(1, 4)]
        self.assertTrue(C.check_crucible_discipline(chs))

    def test_allows_two_consecutive_crucible_chapters(self) -> None:
        chs = [_chapter(1, cost="寿元"), _chapter(2, cost="记忆"), _chapter(3, cost=None)]
        self.assertFalse(C.check_crucible_discipline(chs))

    def test_catches_payoff_before_plant(self) -> None:
        bible = Bible.load()
        tid = bible.threads[0].id
        chs = [_chapter(1, payoffs=[tid])]
        self.assertTrue(any(v.rule == "伏笔顺序" for v in C.check_threads(bible, chs)))

    def test_catches_short_arc(self) -> None:
        chs = [_chapter(i) for i in range(1, 4)]
        self.assertTrue(C.check_arc_length(chs))


class TestGeneratedOutlinePasses(unittest.TestCase):
    """真实大纲必须零违规。"""

    @classmethod
    def setUpClass(cls) -> None:
        cls.bible = Bible.load()
        cls.chapters, _ = build(cls.bible)
        cls.results = C.run_all(cls.bible, cls.chapters)

    def test_all_rules_pass(self) -> None:
        failures = {k: [str(v) for v in vs] for k, vs in self.results.items() if vs}
        self.assertEqual(failures, {}, f"大纲存在违规：{failures}")

    def test_every_thread_planted_and_paid(self) -> None:
        planted = {t for c in self.chapters for t in c.plants}
        paid = {t for c in self.chapters for t in c.payoffs}
        ids = {t.id for t in self.bible.threads}
        self.assertEqual(planted, ids)
        self.assertEqual(paid, ids)

    def test_long_threads_echo_within_100_chapters(self) -> None:
        mentions: dict[str, list[int]] = {t.id: [] for t in self.bible.threads}
        for c in self.chapters:
            for tid in c.plants + c.payoffs + c.echoes:
                mentions[tid].append(c.number)
        for t in self.bible.threads:
            if t.scale != "long":
                continue
            pts = sorted(mentions[t.id])
            for a, b in zip(pts, pts[1:]):
                self.assertLessEqual(b - a, 100, f"{t.id} 沉寂了 {b - a} 章")


class TestBibleValidation(unittest.TestCase):
    def test_rejects_thread_paid_before_planted(self) -> None:
        bible = Bible.load()
        bad = bible.threads[0].__class__(id="TX", name="坏伏笔", plant=500, payoff=100, scale="mid")
        bible.threads.append(bad)
        with self.assertRaises(BibleError):
            bible.validate()

    def test_rejects_thin_entity_pool(self) -> None:
        bible = Bible.load()
        vol = bible.volumes[0]
        bible.volumes[0] = vol.__class__(**{**vol.__dict__, "foes": ["只有一个"]})
        with self.assertRaises(BibleError):
            bible.validate()


if __name__ == "__main__":
    unittest.main()
