"""Gmail through a small Google Apps Script you run in your own Google account.

No password leaves Google: the script runs as you, inside Google, and only does what's below.
Stimworld calls its web app address (outbound, so nothing in Home Assistant is exposed) with one
request per sync: the changes to make (unstar, archive, star again), and it answers with what's
starred now. A random key, made by Stimworld and written into the script, stops anyone else who
learns the address from using it.

Message ids: the script uses Gmail's hex ids; Stimworld keys email tasks by the same number in
decimal (as IMAP's X-GM-MSGID gives it), so switching from the app password keeps every task.
"""

from __future__ import annotations

import logging
import re
import secrets
from html import unescape
from email.utils import parseaddr

import httpx

from .db import Database
from .gmail import MailError, Push, Result

log = logging.getLogger(__name__)
KEY_NAME = "gmail_bridge_key"
URL_PATTERN = re.compile(r"^https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec$")

SCRIPT = r"""/**
 * Stimworld: starred Gmail as tasks.
 * Runs in your own Google account. Stimworld calls it to read your starred emails
 * (subject, sender, date, link only) and to unstar, archive or star them again.
 * Deploy: Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 * The key below is what stops anyone else using it. Keep it private.
 */
const KEY = '__KEY__';
const MAX = 300;

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'Bad request' }); }
  if (!req || req.key !== KEY) return out_({ ok: false, error: 'Wrong key' });
  const pushed = {};
  (req.pushes || []).forEach(function (p) { pushed[p.id] = apply_(p); });
  const starred = [];
  const threads = GmailApp.search('is:starred', 0, 200);
  for (let i = 0; i < threads.length && starred.length < MAX; i++) {
    const t = threads[i];
    const inInbox = t.isInInbox();
    const messages = t.getMessages();
    for (let j = 0; j < messages.length && starred.length < MAX; j++) {
      const m = messages[j];
      if (!m.isStarred()) continue;
      starred.push({ id: m.getId(), thread: t.getId(), subject: m.getSubject(), from: m.getFrom(),
                     received: m.getDate().toISOString(), in_inbox: inInbox });
    }
  }
  return out_({ ok: true, account: Session.getEffectiveUser().getEmail(), starred: starred, pushed: pushed });
}

// Run this once from the editor (pick "authorize" next to Run) so Google asks for Gmail access.
function authorize() {
  GmailApp.search('is:starred', 0, 1);
}

function doGet() {
  return out_({ ok: true, app: 'stimworld-gmail', note: 'Stimworld calls this with POST.' });
}

function apply_(p) {
  try {
    const m = GmailApp.getMessageById(p.id);
    if (!m) return true;  // gone from Gmail: nothing to change
    if (p.action === 'done' || p.action === 'unstar') {
      m.unstar();
      if (p.action === 'done' && p.archive) m.getThread().moveToArchive();
    } else if (p.action === 'open') {
      m.star();
      if (p.inbox) m.getThread().moveToInbox();
    }
    return true;
  } catch (err) {
    return false;
  }
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
"""


def page_text(page: str) -> str:
    """The readable text of a page Google sent instead of the script's JSON."""
    page = re.sub(r"(?is)<(script|style)\b.*?</\1>", " ", page)
    return " ".join(unescape(re.sub(r"<[^>]+>", " ", page)).split())


def page_error(url: str, page: str) -> str:
    """Turn the web page Google sent back into what went wrong and how to fix it."""
    text = page_text(page)
    log.warning("Gmail script answered with a page, not JSON (%s): %s", url[:80], text[:500])
    if "accounts.google.com" in url or "ServiceLogin" in page[:5000]:
        return "Google asked for a sign-in. Redeploy the script with 'Who has access: Anyone'."
    if re.search(r"authori[sz]ation is required|needs your permission|permission to access|does not have permission|required permissions", text, re.I):
        return ("Google hasn't given your script permission to read Gmail yet. In the script editor, pick authorize "
                "in the menu next to Run, press Run and allow access, then connect again.")
    if re.search(r"script function not found|doPost", text, re.I):
        return ("Your Gmail script is missing part of its code. Copy the script from Stimworld again, paste it over the "
                "old one, and deploy a new version (Deploy → Manage deployments → pencil → New version).")
    detail = re.sub(r"^(Google Apps Script|Error)\s*", "", text).strip()[:200]
    return f"Your Gmail script stopped with an error: {detail or 'no details from Google'}"


def bridge_key(db: Database) -> str:
    key = db.kv_get(KEY_NAME)
    if not key:
        key = secrets.token_urlsafe(24)
        db.kv_set(KEY_NAME, key)
    return key


def script_for(db: Database) -> str:
    return SCRIPT.replace("__KEY__", bridge_key(db))


def valid_url(url: str) -> bool:
    return bool(URL_PATTERN.match(url or ""))


def to_decimal(hex_id: str) -> str:
    return str(int(hex_id, 16))


def to_hex(decimal_id: str) -> str:
    return format(int(decimal_id), "x")


class GmailBridge:
    """Same shape as GmailMailbox: .address and a blocking .run(pushes) -> Result."""

    kind = "bridge"

    def __init__(self, url: str, key: str, transport: httpx.BaseTransport | None = None) -> None:
        self.url = url
        self.key = key
        self.address = ""
        self._transport = transport

    def run(self, pushes: list[Push]) -> Result:
        body = {"key": self.key, "max": 300,
                "pushes": [{"id": to_hex(p.msgid), "action": p.action, "archive": p.archive, "inbox": p.inbox}
                           for p in pushes]}
        try:
            with httpx.Client(timeout=60, follow_redirects=True, transport=self._transport) as client:
                # Apps Script answers a POST with a redirect to its result, which httpx fetches with GET
                resp = client.post(self.url, json=body)
        except httpx.HTTPError as err:
            raise MailError(f"Couldn't reach your Gmail script: {err}") from err
        if resp.status_code == 404:
            raise MailError("Your Gmail script's address wasn't found. Copy the web app URL again from Deploy → Manage deployments.")
        if resp.status_code >= 400:
            raise MailError(f"Your Gmail script answered {resp.status_code}. Check it's deployed with access for Anyone.")
        try:
            data = resp.json()
        except ValueError:
            raise MailError(page_error(str(resp.url), resp.text)) from None
        if not data.get("ok"):
            error = data.get("error") or "unknown error"
            if error == "Wrong key":
                raise MailError("Your Gmail script has a different key. Copy the script from Stimworld's Settings again, "
                                "paste it over the old one, and deploy a new version.")
            raise MailError(f"Your Gmail script said: {error}")
        self.address = data.get("account") or self.address
        result = Result()
        for hex_id, ok in (data.get("pushed") or {}).items():
            result.pushed[to_decimal(hex_id)] = bool(ok)
        for m in data.get("starred") or []:
            name, addr = parseaddr(m.get("from") or "")
            result.starred.append({
                "id": to_decimal(m["id"]),
                "subject": " ".join(str(m.get("subject") or "").split())[:300] or "(no subject)",
                "from_name": name or addr,
                "from_addr": addr,
                "received": m.get("received"),
                "in_inbox": bool(m.get("in_inbox")),
                "link": f"https://mail.google.com/mail/?authuser={self.address}#all/{m.get('thread') or m['id']}",
            })
        return result
