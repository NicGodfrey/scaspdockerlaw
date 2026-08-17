"""故事圣经的数据模型：加载 data/world.json 并做结构校验。

境界用一个全局「阶位索引」(stage index) 表示，把十五个大境界的所有小层
铺平成一条 0..N 的直线，便于在卷内做单调插值。
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from functools import cached_property
from pathlib import Path

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "world.json"


@dataclass(frozen=True)
class Realm:
    name: str
    levels: int
    mark: str


@dataclass(frozen=True)
class Volume:
    index: int
    name: str
    start: int
    end: int
    stage_start: int
    stage_end: int
    arena: str
    theme: str
    turn: str
    places: list[str]
    foes: list[str]
    items: list[str]
    arts: list[str]

    @property
    def length(self) -> int:
        return self.end - self.start + 1


@dataclass(frozen=True)
class Thread:
    id: str
    name: str
    plant: int
    payoff: int
    scale: str


@dataclass(frozen=True)
class Companion:
    name: str
    join_chapter: int
    role: str


@dataclass(frozen=True)
class CrucibleVein:
    vein: int
    unlock: str
    volume: int


class BibleError(ValueError):
    """圣经数据不自洽时抛出。"""


@dataclass
class Bible:
    title: str
    total_chapters: int
    realms: list[Realm]
    volumes: list[Volume]
    threads: list[Thread]
    companions: list[Companion]
    veins: list[CrucibleVein]
    costs: list[str]
    hook_types: list[str]
    _ladder: list[tuple[str, int]] = field(default_factory=list, repr=False)

    # ---------- 加载 ----------

    @classmethod
    def load(cls, path: Path | str = DATA_PATH) -> "Bible":
        raw = json.loads(Path(path).read_text(encoding="utf-8"))
        bible = cls(
            title=raw["title"],
            total_chapters=raw["total_chapters"],
            realms=[Realm(**r) for r in raw["realms"]],
            volumes=[Volume(**v) for v in raw["volumes"]],
            threads=[Thread(**t) for t in raw["threads"]],
            companions=[Companion(**c) for c in raw["companions"]],
            veins=[CrucibleVein(**v) for v in raw["crucible_veins"]],
            costs=list(raw["costs"]),
            hook_types=list(raw["hook_types"]),
        )
        bible._build_ladder()
        bible.validate()
        return bible

    def _build_ladder(self) -> None:
        ladder: list[tuple[str, int]] = []
        for realm in self.realms:
            for lv in range(1, realm.levels + 1):
                ladder.append((realm.name, lv))
        self._ladder = ladder

    # ---------- 境界阶梯 ----------

    @property
    def ladder_size(self) -> int:
        return len(self._ladder)

    def stage_name(self, stage: int) -> str:
        """把阶位索引翻译成人类可读的境界名，例如 '开脉境九重'。"""
        stage = max(0, min(stage, self.ladder_size - 1))
        realm, level = self._ladder[stage]
        target = next(r for r in self.realms if r.name == realm)
        if target.levels == 1:
            return realm
        return f"{realm}{_CN_LEVEL[level]}重"

    def realm_of(self, stage: int) -> str:
        stage = max(0, min(stage, self.ladder_size - 1))
        return self._ladder[stage][0]

    # ---------- 查询 ----------

    def volume_of(self, chapter: int) -> Volume:
        for vol in self.volumes:
            if vol.start <= chapter <= vol.end:
                return vol
        raise BibleError(f"第 {chapter} 章不属于任何一卷")

    def companions_by(self, chapter: int) -> list[str]:
        return [c.name for c in self.companions if c.join_chapter <= chapter]

    def veins_by(self, volume_index: int) -> list[CrucibleVein]:
        return [v for v in self.veins if v.volume <= volume_index]

    @cached_property
    def threads_by_plant(self) -> dict[int, list[Thread]]:
        out: dict[int, list[Thread]] = {}
        for t in self.threads:
            out.setdefault(t.plant, []).append(t)
        return out

    @cached_property
    def threads_by_payoff(self) -> dict[int, list[Thread]]:
        out: dict[int, list[Thread]] = {}
        for t in self.threads:
            out.setdefault(t.payoff, []).append(t)
        return out

    def open_threads_at(self, chapter: int) -> list[Thread]:
        return [t for t in self.threads if t.plant <= chapter < t.payoff]

    # ---------- 校验 ----------

    def validate(self) -> None:
        errs: list[str] = []

        # 卷次必须首尾相接并覆盖全书
        ordered = sorted(self.volumes, key=lambda v: v.start)
        if ordered[0].start != 1:
            errs.append("第一卷必须从第 1 章开始")
        if ordered[-1].end != self.total_chapters:
            errs.append(f"最后一卷必须结束于第 {self.total_chapters} 章")
        for prev, nxt in zip(ordered, ordered[1:]):
            if nxt.start != prev.end + 1:
                errs.append(f"卷 {prev.index} 与卷 {nxt.index} 章次不连续")

        # 境界必须单调不降，且卷间衔接
        for prev, nxt in zip(ordered, ordered[1:]):
            if nxt.stage_start < prev.stage_end:
                errs.append(f"卷 {nxt.index} 的起始境界低于卷 {prev.index} 的结束境界")
        for vol in ordered:
            if vol.stage_end < vol.stage_start:
                errs.append(f"卷 {vol.index} 境界倒退")
            if vol.stage_end >= self.ladder_size:
                errs.append(f"卷 {vol.index} 的 stage_end 超出境界阶梯上限")

        # 伏笔必须落在书内，且先埋后收
        for t in self.threads:
            if not (1 <= t.plant <= self.total_chapters):
                errs.append(f"伏笔 {t.id} 的埋设章超出范围")
            if not (1 <= t.payoff <= self.total_chapters):
                errs.append(f"伏笔 {t.id} 的兑现章超出范围")
            if t.payoff <= t.plant:
                errs.append(f"伏笔 {t.id} 必须先埋后收")

        # 每卷都要有足够的实体池来生成不重复的标题。
        # 类型化插槽要求每一类单独够用，不能靠总数掩盖某一类为空。
        for vol in ordered:
            for label, pool in (
                ("places", vol.places),
                ("foes", vol.foes),
                ("items", vol.items),
                ("arts", vol.arts),
            ):
                if len(pool) < 3:
                    errs.append(f"卷 {vol.index} 的 {label} 池只有 {len(pool)} 项，至少需要 3 项")
            total = len(vol.places) + len(vol.foes) + len(vol.items) + len(vol.arts)
            if total < 12:
                errs.append(f"卷 {vol.index} 的实体池过小（{total}），标题会重复")

        if errs:
            raise BibleError("圣经数据不自洽：\n  - " + "\n  - ".join(errs))


_CN_LEVEL = {1: "一", 2: "二", 3: "三", 4: "四", 5: "五", 6: "六", 7: "七", 8: "八", 9: "九"}
