"""Register (register)
For: your places and things: Register puts its parts together, and this file names everything the old register.py offered.
Remember: add a method to the part for its job, not here."""

from __future__ import annotations

from ..work import Work
from .rows import RowsPart
from .views import ViewsPart
from .fields import FieldsPart
from .things import ThingsPart
from .ties import TiesPart
from .importing import ImportPart
from .basics import BARE_DOMAIN, BUILT_IN_COLUMNS, CUSTOM_KEY, DETAIL_FIELDS, FIELD_TYPES, KINDS, PLACE_KINDS, STATUSES, THING_KINDS, TIE_KINDS, _clean_details  # noqa: F401


class Register(RowsPart, ViewsPart, FieldsPart, ThingsPart, TiesPart, ImportPart):
    def __init__(self, work: Work) -> None:
        self.work = work
        self.db = work.db
