"""The Gmail script bridge against a pretend Apps Script web app (it answers a POST with a
302 to script.googleusercontent.com, like the real one)."""

import json

import httpx
import pytest

from app.gmail import Push
from app.gmail_bridge import GmailBridge, script_for, to_decimal, to_hex
from app.main import create_app
from app.work import ValidationError

from .conftest import make_settings, run
from .test_email import FakeGmail

URL = "https://script.google.com/macros/s/AKfycbTEST123/exec"


class FakeScript:
    """Starred mail by hex id, the way GmailApp sees it."""

    def __init__(self, key):
        self.key = key
        self.mail = {"18c2a1b3f4d5e6f7": {"subject": "Quote for split system", "from": "EnviroGroup <hello@enviro.example>",
                                          "starred": True, "inbox": True, "thread": "18c2a1b3f4d5e6f0"}}
        self.pending = None
        self.signin = False
        self.page = None
        self.requests = []

    def handler(self, request: httpx.Request) -> httpx.Response:
        self.requests.append((request.method, request.url.host))
        if request.url.host == "script.google.com":
            assert request.method == "POST"
            if self.signin:
                return httpx.Response(302, headers={"Location": "https://accounts.google.com/ServiceLogin"})
            self.pending = json.loads(request.content)
            return httpx.Response(302, headers={"Location": "https://script.googleusercontent.com/macros/echo?user_content_key=abc"})
        if request.url.host == "accounts.google.com":
            return httpx.Response(200, text="<html>Sign in</html>")
        assert request.method == "GET"  # the redirect is followed with GET
        if self.page:
            return httpx.Response(200, text=self.page)
        req = self.pending
        if req["key"] != self.key:
            return httpx.Response(200, json={"ok": False, "error": "Wrong key"})
        pushed = {}
        for p in req["pushes"]:
            m = self.mail.get(p["id"])
            if m:
                if p["action"] in ("done", "unstar"):
                    m["starred"] = False
                    if p["action"] == "done" and p["archive"]:
                        m["inbox"] = False
                if p["action"] == "open":
                    m["starred"] = True
                    m["inbox"] = m["inbox"] or p["inbox"]
            pushed[p["id"]] = True
        starred = [{"id": k, "thread": v["thread"], "subject": v["subject"], "from": v["from"],
                    "received": "2026-12-06T22:15:00.000Z", "in_inbox": v["inbox"]} for k, v in self.mail.items() if v["starred"]]
        return httpx.Response(200, json={"ok": True, "account": "matt@gmail.com", "starred": starred, "pushed": pushed})


def test_ids_match_imap():
    assert to_decimal("18c2a1b3f4d5e6f7") == str(0x18c2a1b3f4d5e6f7)
    assert to_hex(to_decimal("18c2a1b3f4d5e6f7")) == "18c2a1b3f4d5e6f7"


def test_bridge_reads_and_writes():
    fake = FakeScript("k1")
    bridge = GmailBridge(URL, "k1", transport=httpx.MockTransport(fake.handler))
    r = bridge.run([])
    [m] = r.starred
    assert m["id"] == to_decimal("18c2a1b3f4d5e6f7") and m["from_name"] == "EnviroGroup"
    assert m["subject"] == "Quote for split system" and m["in_inbox"]
    assert m["link"] == "https://mail.google.com/mail/?authuser=matt@gmail.com#all/18c2a1b3f4d5e6f0"
    assert bridge.address == "matt@gmail.com"
    r = bridge.run([Push(m["id"], "done", archive=True)])
    assert r.pushed == {m["id"]: True} and r.starred == []
    assert fake.mail["18c2a1b3f4d5e6f7"] == {**fake.mail["18c2a1b3f4d5e6f7"], "starred": False, "inbox": False}


def test_bridge_errors_are_plain():
    from app.gmail import MailError
    fake = FakeScript("right")
    with pytest.raises(MailError, match="different key"):
        GmailBridge(URL, "wrong", transport=httpx.MockTransport(fake.handler)).run([])
    fake.signin = True
    with pytest.raises(MailError, match="Anyone"):
        GmailBridge(URL, "right", transport=httpx.MockTransport(fake.handler)).run([])
    fake.signin = False
    bridge = GmailBridge(URL, "right", transport=httpx.MockTransport(fake.handler))
    # Google's own error pages are web pages too, and aren't a sign-in
    fake.page = "<html><head><title>Error</title><style>b{}</style></head><body>Authorization is required to perform that action.</body></html>"
    with pytest.raises(MailError, match="permission to read Gmail") as err:
        bridge.run([])
    assert "Anyone" not in str(err.value)
    fake.page = "<html><body>Exception: The script does not have permission to perform that action. Required permissions: (https://mail.google.com/)</body></html>"
    with pytest.raises(MailError, match="permission to read Gmail"):
        bridge.run([])
    fake.page = "<html><title>Error</title><body>Script function not found: doPost</body></html>"
    with pytest.raises(MailError, match="missing part of its code"):
        bridge.run([])
    fake.page = "<html><title>Error</title><body>TypeError: Cannot read properties of null (line 55, file &quot;Code&quot;)</body></html>"
    with pytest.raises(MailError, match='stopped with an error: TypeError: Cannot read properties of null \\(line 55, file "Code"\\)'):
        bridge.run([])


def test_script_has_this_installs_key(app):
    db = app.state.db
    script = script_for(db)
    key = db.kv_get("gmail_bridge_key")
    assert f"const KEY = '{key}';" in script and "__KEY__" not in script
    assert script_for(db) == script  # the key stays the same
    assert "function authorize()" in script and "doPost" in script and "GmailApp.search('is:starred'" in script


def test_switching_from_app_password_keeps_tasks(tmp_path, clock, ha, monkeypatch):
    imap = FakeGmail()
    imap.star(to_decimal("18c2a1b3f4d5e6f7"), "Quote for split system", "EnviroGroup")
    app = create_app(make_settings(tmp_path), clock=clock, ha=ha, gmail=imap)
    eng = app.state.engine
    run(eng.email.sync_gmail())
    [task] = [i for i in eng.work.items_for_state({}, {}) if i["kind"] == "email"]
    eng.work.update_item(task["id"], {"title": "Book the split system install"})

    fake = FakeScript(eng.db.kv_get("gmail_bridge_key") or "")
    import app.engine as engine_mod
    real = engine_mod.GmailBridge
    class Patched(real):
        def __init__(self, url, key):
            super().__init__(url, key, transport=httpx.MockTransport(fake.handler))

    monkeypatch.setattr(engine_mod, "GmailBridge", Patched)
    with pytest.raises(ValidationError):
        eng.work.update_settings({"gmail_bridge_url": "https://example.com/exec"})
    eng.work.update_settings({"gmail_bridge_url": URL})
    eng.choose_gmail()
    fake.key = eng.db.kv_get("gmail_bridge_key")  # the key Stimworld wrote into the script
    assert eng.email.status()["gmail"]["method"] == "bridge"
    run(eng.email.sync_gmail())
    assert eng.email.status()["gmail"]["ok"] and eng.email.status()["gmail"]["account"] == "matt@gmail.com"
    tasks = [i for i in eng.work.items_for_state({}, {}) if i["kind"] == "email"]
    assert [(t["id"], t["title"]) for t in tasks] == [(task["id"], "Book the split system install")]  # same task, your title
    eng.work.complete(task["id"])
    run(eng.email.sync_gmail())
    assert not fake.mail["18c2a1b3f4d5e6f7"]["starred"]
    eng.work.update_settings({"gmail_bridge_url": ""})
    eng.choose_gmail()
    assert eng.email.gmail is imap  # back to the app password
