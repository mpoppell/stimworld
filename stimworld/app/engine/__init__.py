"""Engine (engine)
For: everything Stimworld does over time: Engine puts its parts together, and this file names everything the old engine.py offered.
Remember: choose_gmail stays here, because a test swaps GmailBridge in this module. Add other methods to the part for their job."""

from __future__ import annotations

from zoneinfo import ZoneInfo
import asyncio
from ..agenda import Agenda
from ..asana import AsanaClient
from ..asana_sync import AsanaSync
from ..db import Database
from ..email_sync import EmailSync
from ..gmail import GmailMailbox
from ..gmail_bridge import GmailBridge
from ..gmail_bridge import bridge_key
from ..gmail_bridge import valid_url
from ..ha import HomeAssistant
from ..timer import Timer
from ..todo_sync import TodoSync
from ..work import Work
from .presence import PresencePart
from .events import EventsPart
from .focus import FocusPart
from .syncing import SyncPart
from .linking import LinkingPart
from .tasks import TasksPart
from .bulk import BulkPart
from .running import RunningPart
from .health import HealthPart
from .asking import AskingPart
from .blocks import BlocksPart
from .moving import MovingPart
from .worked import WorkedPart
from .moments import RemindersPart
from .routing import RouterPart
from .pausing import PausingPart
from .basics import ACTION_PREFIX, AGENDA_SECONDS, ASANA_SECONDS, CONTEXT_EVENT, EMAIL_SECONDS, OVERRIDE_KEY, PRESENCE_SECONDS, TICK_SECONDS, TIMER_EVENT, TODO_SECONDS, UPDATED_EVENT, _covers_day, _iso, log  # noqa: F401


class Engine(PresencePart, EventsPart, FocusPart, SyncPart, LinkingPart, TasksPart, BulkPart, RunningPart, HealthPart, AskingPart,
             PausingPart, BlocksPart, MovingPart, WorkedPart, RemindersPart, RouterPart):
    def __init__(self, db: Database, ha: HomeAssistant, tz: ZoneInfo | None = None,
                 panel_path: str | None = None, clock=None, gmail: GmailMailbox | None = None,
                 asana: AsanaClient | None = None) -> None:
        self.db = db
        self.ha = ha
        self.tz = tz or ZoneInfo("Australia/Melbourne")
        self.panel_path = panel_path
        self._clock = clock
        self.work = Work(db, self.clock)
        from ..register import Register
        self.register = Register(self.work)
        from ..files import Files
        from ..rules import Rules
        self.files = Files(self.work, db.path.parent / "thumbs")
        self.rules = Rules(self.work)
        self._rules_day = None
        self.timer = Timer(db, self.clock, self.work.settings, hold=lambda at: self.meeting_now(at))
        self.todo = TodoSync(db, self.work, ha, self.clock)
        self._imap = gmail  # the app-password mailbox, if set up in the app's Configuration
        self.email = EmailSync(db, self.work, self.clock, gmail)
        self.choose_gmail()
        self._email_task: asyncio.Task | None = None
        self.asana = AsanaSync(db, self.work, self.clock, asana)
        self.make_asana = AsanaClient  # how a pasted token becomes a client
        self._asana_task: asyncio.Task | None = None
        self.agenda = Agenda(self.ha.calendar_events, self.tz)
        self.agenda.lookup = self._google_calendar_id
        self._ahead_day: str | None = None
        self.presence: str | None = None
        self.holidays: dict[str, bool] = {}
        self.last_context: str | None = None
        self.version = 0
        self._listeners: set[asyncio.Queue] = set()
        self._sync_soon: set[str] = set()
        self._sync_task: asyncio.Task | None = None

    def choose_gmail(self) -> None:
        """The Apps Script bridge when its address is saved, otherwise the app password (if any)."""
        url = self.work.settings().get("gmail_bridge_url") or ""
        current = self.email.gmail
        if url and valid_url(url):
            if not (isinstance(current, GmailBridge) and current.url == url):
                self.email.gmail = GmailBridge(url, bridge_key(self.db))
        else:
            self.email.gmail = self._imap
