"""Gmail over IMAP, with an app password.

Starred emails become tasks. Only the subject, sender, date and a link are read: never the body.
One session does everything for a sync: send our waiting changes (unstar, archive, star again),
then read what's starred now.

Gmail's IMAP extensions used: X-GM-MSGID (a message's permanent id), X-GM-THRID (its thread, for
the link) and X-GM-LABELS (to see whether it's in the inbox, and to archive it). A star is the
IMAP \\Flagged flag.
"""

from __future__ import annotations

import imaplib
import logging
import re
from dataclasses import dataclass, field
from datetime import timezone
from email.header import decode_header, make_header
from email.parser import BytesHeaderParser
from email.utils import parseaddr, parsedate_to_datetime

log = logging.getLogger(__name__)

HOST = "imap.gmail.com"
MAX_MESSAGES = 300  # the newest starred emails; older ones are left alone


class MailError(Exception):
    """Gmail couldn't be reached or refused the sign-in. The message is for the user."""


@dataclass
class Push:
    """A change to send: done (unstar, and archive if asked), open (star again, back to the
    inbox if it was there) or unstar (the task was deleted or archived)."""
    msgid: str
    action: str
    archive: bool = False
    inbox: bool = False


@dataclass
class Result:
    starred: list[dict] = field(default_factory=list)
    pushed: dict[str, bool] = field(default_factory=dict)


def _decode(value: str | None) -> str:
    if not value:
        return ""
    try:
        return str(make_header(decode_header(value)))
    except Exception:  # noqa: BLE001 - a badly encoded header shouldn't stop the sync
        return value


def _list_attrs(line: bytes) -> tuple[set[str], str]:
    """(attributes, mailbox name) from one LIST response line."""
    text = line.decode("utf-8", "replace")
    m = re.match(r'\((?P<attrs>[^)]*)\)\s+(?:"[^"]*"|NIL)\s+(?P<name>.+)$', text)
    if not m:
        return set(), ""
    name = m.group("name").strip()
    if name.startswith('"') and name.endswith('"'):
        name = name[1:-1]
    return set(m.group("attrs").split()), name


def _labels(meta: str) -> list[str]:
    m = re.search(r'X-GM-LABELS \(((?:[^()"]|"(?:[^"\\]|\\.)*")*)\)', meta)
    if not m:
        return []
    return [a or b.replace('\\"', '"').replace("\\\\", "\\")
            for a, b in re.findall(r'([^\s"]+)|"((?:[^"\\]|\\.)*)"', m.group(1))]


def parse_fetch(data: list, account: str) -> list[dict]:
    """Messages from a UID FETCH of (UID X-GM-MSGID X-GM-THRID X-GM-LABELS BODY.PEEK[HEADER.FIELDS ...])."""
    out = []
    for part in data:
        if not isinstance(part, tuple) or len(part) < 2:
            continue
        meta = part[0].decode("utf-8", "replace")
        msgid = re.search(r"X-GM-MSGID (\d+)", meta)
        if not msgid:
            continue
        thread = re.search(r"X-GM-THRID (\d+)", meta)
        uid = re.search(r"UID (\d+)", meta)
        headers = BytesHeaderParser().parsebytes(part[1])
        name, addr = parseaddr(_decode(headers.get("From")))
        received = None
        try:
            if headers.get("Date"):
                dt = parsedate_to_datetime(headers["Date"])
                received = (dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)).isoformat(timespec="seconds")
        except (TypeError, ValueError):
            received = None
        labels = _labels(meta)
        thread_hex = format(int(thread.group(1)), "x") if thread else format(int(msgid.group(1)), "x")
        out.append({
            "id": msgid.group(1),
            "uid": uid.group(1) if uid else None,
            "subject": " ".join(_decode(headers.get("Subject")).split())[:300] or "(no subject)",
            "from_name": name or addr,
            "from_addr": addr,
            "received": received,
            "in_inbox": "\\Inbox" in labels,
            "link": f"https://mail.google.com/mail/?authuser={account}#all/{thread_hex}",
        })
    return out


class GmailMailbox:
    def __init__(self, address: str, password: str) -> None:
        self.address = address.strip()
        self.password = password.replace(" ", "")  # Google shows app passwords in groups of four

    def run(self, pushes: list[Push]) -> Result:
        """Blocking: call from a thread."""
        try:
            imap = imaplib.IMAP4_SSL(HOST, 993, timeout=30)
        except OSError as err:
            raise MailError(f"Couldn't reach Gmail: {err}") from err
        try:
            try:
                imap.login(self.address, self.password)
            except imaplib.IMAP4.error as err:
                raise MailError("Gmail refused the sign-in. Check the address and the app password "
                                "(Google account → Security → App passwords), and that IMAP is on in Gmail's settings.") from err
            all_mail = self._all_mail(imap)
            typ, _ = imap.select(f'"{all_mail}"')
            if typ != "OK":
                raise MailError(f"Couldn't open {all_mail} in Gmail.")
            result = Result()
            for push in pushes:
                result.pushed[push.msgid] = self._push(imap, push)
            typ, data = imap.uid("SEARCH", None, "FLAGGED")
            uids = data[0].split() if typ == "OK" and data and data[0] else []
            uids = uids[-MAX_MESSAGES:]
            if uids:
                typ, data = imap.uid("FETCH", b",".join(uids).decode(),
                                     "(UID X-GM-MSGID X-GM-THRID X-GM-LABELS BODY.PEEK[HEADER.FIELDS (SUBJECT FROM DATE)])")
                if typ != "OK":
                    raise MailError("Gmail didn't return the starred emails.")
                result.starred = parse_fetch(data, self.address)
            return result
        except imaplib.IMAP4.error as err:
            raise MailError(f"Gmail said: {err}") from err
        except OSError as err:
            raise MailError(f"Lost the connection to Gmail: {err}") from err
        finally:
            try:
                imap.logout()
            except Exception:  # noqa: BLE001
                pass

    @staticmethod
    def _all_mail(imap: imaplib.IMAP4) -> str:
        """All Mail's name depends on the account's language; its \\All attribute doesn't."""
        typ, data = imap.list()
        if typ == "OK":
            for line in data or []:
                if isinstance(line, bytes):
                    attrs, name = _list_attrs(line)
                    if "\\All" in attrs and name:
                        return name
        return "[Gmail]/All Mail"

    @staticmethod
    def _push(imap: imaplib.IMAP4, push: Push) -> bool:
        typ, data = imap.uid("SEARCH", None, "X-GM-MSGID", push.msgid)
        uids = data[0].split() if typ == "OK" and data and data[0] else []
        if not uids:
            return True  # the email is gone from Gmail: nothing left to change
        uid = uids[-1].decode()
        steps = []
        if push.action in ("done", "unstar"):
            steps.append(("-FLAGS", "(\\Flagged)"))
            if push.action == "done" and push.archive:
                steps.append(("-X-GM-LABELS", "(\\Inbox)"))
        elif push.action == "open":
            steps.append(("+FLAGS", "(\\Flagged)"))
            if push.inbox:
                steps.append(("+X-GM-LABELS", "(\\Inbox)"))
        for what, value in steps:
            typ, _ = imap.uid("STORE", uid, what, value)
            if typ != "OK":
                log.warning("Gmail didn't accept %s %s on %s", what, value, push.msgid)
                return False
        return True
