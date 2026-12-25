"""Connections (connections)
For: one connections list for everything: Connections puts its parts together, and this file names everything the old connections.py offered.
Remember: add a method to the part for its job, not here."""

from __future__ import annotations

from typing import TYPE_CHECKING

from .ends import EndsPart
from .changing import ChangingPart
from .reading import ReadingPart
from .getting import GettingPart
from .searching import SearchingPart
from .outline import OutlinePart
from .asking import AskingPart
from .kinds import ALLOWED, ANY, END_KINDS, End, FIELDS, KINDS, LABELS, LinkError, _stamp, as_end  # noqa: F401


if TYPE_CHECKING:
    from ..work import Work


class Connections(EndsPart, ChangingPart, ReadingPart, GettingPart, SearchingPart, OutlinePart, AskingPart):
    def __init__(self, work: Work) -> None:
        self.work = work
        self.db = work.db
