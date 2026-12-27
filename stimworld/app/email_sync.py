"""Emails as tasks.

Gmail: starred emails become tasks (key email:gmail:<X-GM-MSGID>). Ticking a task off unstars the
email and, by default, archives it; restoring the task stars it again and puts it back in the
inbox if it was there. Deleting or archiving the task unstars the email. Unstarring in Gmail
takes the task off your lists; starring it again brings it back, with its history.

Other mail (Outlook, for now) arrives through import_email: whatever route reads it (a Home
Assistant automation, a scheduled job) sends the flagged emails here, keyed email:<source>:<id>.

Only metadata is kept: subject, sender, date and a link. Never the body.
"""

from __future__ import annotations

import asyncio
import json
import logging
from datetime import datetime
from typing import Callable

from .db import Database
from .gmail import GmailMailbox, MailError, Push
from .work import ValidationError, Work

log = logging.getLogger(__name__)
STATUS_KEY = "email_status"
SOURCES = {"gmail": "Gmail", "outlook": "Outlook"}


def _iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


class EmailSync:
    def __init__(self, db: Database, work: Work, clock: Callable[[], datetime],
                 gmail: GmailMailbox | None = None) -> None:
        self.db = db
        self.work = work
        self.clock = clock
        self.gmail = gmail
        self._lock = asyncio.Lock()

    # ----- status -----

    def status(self) -> dict:
        saved = self.db.kv_get(STATUS_KEY, {}) or {}
        gmail = {"configured": bool(self.gmail), **(saved.get("gmail") or {})}
        if self.gmail:
            gmail["account"] = self.gmail.address or gmail.get("account")
            gmail["method"] = getattr(self.gmail, "kind", "app_password")
        return {"gmail": gmail, "outlook": saved.get("outlook") or {}}

    def _set_status(self, source: str, **fields) -> None:
        saved = self.db.kv_get(STATUS_KEY, {}) or {}
        saved[source] = {**(saved.get(source) or {}), **fields}
        self.db.kv_set(STATUS_KEY, saved)

    def _stream_for(self, source: str) -> dict | None:
        key = (self.work.settings().get("email_stream") or {}).get(source)
        return self.work.find_stream(key) if key else None

    # ----- Gmail -----

    def _pushes(self, source: str) -> list[tuple[dict, Push]]:
        rows = self.db.all("SELECT * FROM items WHERE source = ? AND json_extract(extra, '$.push') IS NOT NULL", (source,))
        archive = bool(self.work.settings().get("email_done_archive", True))
        out = []
        for row in rows:
            extra = json.loads(row["extra"] or "{}")
            if not row["source_id"]:
                continue
            if extra.get("push") == "remove" or row["status"] in ("archived", "gone"):
                action = "unstar"
            elif row["status"] == "done":
                action = "done"
            else:
                action = "open"
            out.append((row, Push(row["source_id"], action, archive=archive, inbox=bool(extra.get("in_inbox")))))
        return out

    async def sync_gmail(self) -> bool:
        """Send waiting changes, then read what's starred. True if anything changed here."""
        if not self.gmail:
            return False
        async with self._lock:
            waiting = self._pushes("gmail")
            try:
                result = await asyncio.to_thread(self.gmail.run, [p for _, p in waiting])
            except MailError as err:
                log.warning("Gmail: %s", err)
                self._set_status("gmail", ok=False, error=str(err), at=_iso(self.clock()))
                return False
            changed = False
            with self.db.tx():
                for row, push in waiting:
                    if result.pushed.get(push.msgid):
                        extra = json.loads(row["extra"] or "{}")
                        extra.pop("push", None)
                        self.db.run("UPDATE items SET extra = ?, source_status = ? WHERE id = ?",
                                    (json.dumps(extra), "starred" if push.action == "open" else "unstarred", row["id"]))
                        changed = True
                changed = self._apply("gmail", result.starred) or changed
            self._set_status("gmail", ok=True, error=None, at=_iso(self.clock()), starred=len(result.starred),
                             account=self.gmail.address or None)
            return changed

    def _apply(self, source: str, messages: list[dict]) -> bool:
        """The starred (or flagged) emails now: add new ones, update known ones, and take off the
        lists any whose star was removed outside the app."""
        now = _iso(self.clock())
        seen: set[str] = set()
        changed = False
        for m in messages:
            seen.add(m["id"])
            changed = self._upsert(source, m, now) or changed
        for row in self.db.all("SELECT * FROM items WHERE source = ? AND status = 'open'", (source,)):
            extra = json.loads(row["extra"] or "{}")
            if row["source_id"] not in seen and not extra.get("push"):
                self.db.run("UPDATE items SET status = 'gone', source_status = 'unstarred', updated_at = ? WHERE id = ?",
                            (now, row["id"]))
                self.work.log("left", row["id"], {"source": source})
                changed = True
        return changed

    def _upsert(self, source: str, m: dict, now: str) -> bool:
        key = f"email:{source}:{m['id']}"
        row = self.work.item_by_key(key)
        sender = m.get("from_name") or m.get("from_addr") or ""
        meta = {"from": sender, "from_addr": m.get("from_addr"), "received": m.get("received"),
                "in_inbox": bool(m.get("in_inbox"))}
        if row is None:
            stream = self._stream_for(source)
            cur = self.db.run(
                "INSERT INTO items (key, source, source_id, kind, title, link, primary_stream_id, created_at, updated_at, "
                "source_title, source_status, source_seen_at, extra) VALUES (?, ?, ?, 'email', ?, ?, ?, ?, ?, ?, 'starred', ?, ?)",
                (key, source, m["id"], m["subject"], m.get("link"), stream["id"] if stream else None, now, now,
                 m["subject"], now, json.dumps(meta)))
            if stream:
                self.db.run("INSERT INTO item_streams (item_id, stream_id) VALUES (?, ?)", (cur.lastrowid, stream["id"]))
            self.work.log("appeared", cur.lastrowid, {"source": source, "from": sender})
            self.work.mark_new(cur.lastrowid)
            return True
        extra = json.loads(row["extra"] or "{}")
        if extra.get("push"):
            return False  # our change is on its way; ours wins
        changes: dict = {}
        if m["subject"] != row["source_title"] and row["title"] == row["source_title"]:
            changes["title"] = m["subject"]  # follow the subject unless you've renamed the task
        if m.get("link") and m["link"] != row["link"]:
            changes["link"] = m["link"]
        status_back = row["status"] == "gone" and not extra.get("deleted")
        if status_back:
            changes["status"] = "open"
        new_extra = {**extra, **meta}
        if new_extra != extra:
            changes["extra"] = json.dumps(new_extra)
        if not changes:
            self.db.run("UPDATE items SET source_seen_at = ? WHERE id = ?", (now, row["id"]))
            return False
        sets = ", ".join(f"{k} = :{k}" for k in changes)
        self.db.run(f"UPDATE items SET {sets}, source_title = :st, source_status = 'starred', source_seen_at = :now, "
                    f"updated_at = :now WHERE id = :id", {**changes, "st": m["subject"], "now": now, "id": row["id"]})
        if status_back:
            self.work.log("back", row["id"], {"source": source})
        elif "title" in changes:
            self.work.log("source_changed", row["id"], {"fields": ["title"]})
        return status_back or "title" in changes

    # ----- other mail, sent in -----

    def import_email(self, data: dict) -> dict:
        """One email from outside (Outlook). flagged False takes it off the lists again."""
        source = str(data.get("source") or "outlook").lower()
        if source not in SOURCES or source == "gmail":
            raise ValidationError("source must be outlook")
        msg_id = str(data.get("id") or "").strip()
        subject = " ".join(str(data.get("subject") or "").split())[:300] or "(no subject)"
        if not msg_id:
            raise ValidationError("Each email needs its id, so it isn't added twice")
        now = _iso(self.clock())
        with self.db.tx():
            if data.get("flagged", True):
                m = {"id": msg_id, "subject": subject, "from_name": data.get("sender") or data.get("from"),
                     "from_addr": data.get("from_addr"), "received": data.get("received"), "link": data.get("link"),
                     "in_inbox": True}
                self._upsert(source, m, now)
            else:
                row = self.work.item_by_key(f"email:{source}:{msg_id}")
                if row and row["status"] == "open":
                    self.db.run("UPDATE items SET status = 'gone', updated_at = ? WHERE id = ?", (now, row["id"]))
                    self.work.log("left", row["id"], {"source": source})
            self._set_status(source, ok=True, at=now)
        row = self.work.item_by_key(f"email:{source}:{msg_id}")
        return self.work.item(row["id"]) if row else {}
