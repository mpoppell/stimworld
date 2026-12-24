"""Asana sync (asana_sync)
For: keeping your Asana tasks and Stimworld in step: AsanaSync puts its parts together, and this file names everything the old asana_sync.py offered.
Remember: add a method to the part for its job, not here."""

from __future__ import annotations

from datetime import datetime
from typing import Callable
import asyncio
from ..asana import AsanaClient
from ..db import Database
from ..work import Work
from .status import StatusPart
from .reading import ReadPart
from .choosing import ChoosePart
from .applying import ApplyPart
from .upsert import UpsertPart
from .writing import PushPart
from .config import DEFAULT_ASANA, FEED_VERSION, FULL_EVERY, KEEP_COMPLETED, LEGACY, MARKERS, MAX_RULES, REF_FRESH, REF_MAX, RULE_TYPES, SORTS, STATUS_KEY, _clean_rule, _iso, _names, _number, clean_config, legacy_rules, log, merged_config, new_rule  # noqa: F401
from .fields import EFFORT_MINUTES, EFFORT_NAME, ENUM_RANK, ESTIMATE_NAME, NOTES_MAX, NOTES_NAME, _epoch, _on, _refs, descendants, estimate, field, field_text, first_dropdown, first_number, marker_for, notes_fields, option_orders, rank_key, reasons, rule_matches, score, sort_value, task_notes, values  # noqa: F401


class AsanaSync(StatusPart, ReadPart, ChoosePart, ApplyPart, UpsertPart, PushPart):
    def __init__(self, db: Database, work: Work, clock: Callable[[], datetime], client: AsanaClient | None = None) -> None:
        self.db = db
        self.work = work
        self.clock = clock
        self.client = client
        self.token_source: str | None = None  # app (pasted in Stimworld), config (Home Assistant) or test
        self._lock = asyncio.Lock()
