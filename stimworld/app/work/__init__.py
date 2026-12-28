"""Work (work)
For: your streams and tasks: Work puts its parts together, and this file names everything the old work.py offered.
Remember: add a method to the part for its job, not here."""

from __future__ import annotations

from datetime import datetime
from typing import Callable
from ..db import Database
from .settings import SettingsPart
from .history import HistoryPart
from .streams import StreamsPart
from .items import ItemsPart
from .progress import ProgressPart
from .views import ViewsPart
from .quick import QuickPart
from .inbox import InboxPart
from .repeats import RepeatPart
from .checklist import ChecklistPart
from .task_fields import TaskFieldsPart
from .templates import TemplatesPart
from .basics import APP_LINE, DEFAULT_SETTINGS, DEFAULT_STREAMS, ESTIMATES, FLAG_MARKERS, FROM_APP, IMPORTANCE, IMPORTANCE_RANK, ITEM_EDITABLE, MARKERS, REMOVE_THERE, SAFE_SCHEME, SETTINGS_KEY, TWO_WAY, UNDO_COLUMNS, ValidationError, WEEKDAYS, _colour, _date, _datetime, _epoch, _hhmm, _iso, _list_name, _minutes, _one_line, _order_key, _todo_entity, app_link, due_day, monday_of, safe_link, slug, syncs, working_days_between  # noqa: F401


class Work(SettingsPart, HistoryPart, StreamsPart, ItemsPart, ProgressPart, ViewsPart, QuickPart, InboxPart, RepeatPart, ChecklistPart, TaskFieldsPart, TemplatesPart):
    def __init__(self, db: Database, clock: Callable[[], datetime]) -> None:
        from ..links import Links
        self.db = db
        self.clock = clock
        from ..connections import Connections
        from ..meetings import Meetings
        self.connections = Connections(self)
        self.meetings = Meetings(self)
        self.links = Links(self)
