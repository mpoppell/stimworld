import pytest
from fastapi.testclient import TestClient

from app.companion import integration_token
from app.gmail import MailError, Push, Result, _labels, _list_attrs, parse_fetch
from app.main import create_app

from .conftest import make_settings, run


class FakeGmail:
    """A pretend mailbox: msgid -> {subject, from, starred, inbox}."""

    address = "matt@gmail.com"

    def __init__(self) -> None:
        self.mail: dict[str, dict] = {}
        self.fail = False
        self.pushes: list[Push] = []

    def star(self, msgid, subject, sender="Priya", inbox=True):
        self.mail[msgid] = {"subject": subject, "from": sender, "starred": True, "inbox": inbox}

    def run(self, pushes):
        if self.fail:
            raise MailError("Gmail refused the sign-in.")
        result = Result()
        for p in pushes:
            self.pushes.append(p)
            m = self.mail.get(p.msgid)
            if m:
                if p.action in ("done", "unstar"):
                    m["starred"] = False
                    if p.action == "done" and p.archive:
                        m["inbox"] = False
                elif p.action == "open":
                    m["starred"] = True
                    if p.inbox:
                        m["inbox"] = True
            result.pushed[p.msgid] = True
        result.starred = [{"id": k, "subject": v["subject"], "from_name": v["from"], "from_addr": "p@example.com",
                           "received": "2026-12-07T09:00:00+11:00", "in_inbox": v["inbox"],
                           "link": f"https://mail.google.com/mail/?authuser=matt@gmail.com#all/{int(k):x}"}
                          for k, v in self.mail.items() if v["starred"]]
        return result


@pytest.fixture
def gmail():
    return FakeGmail()


@pytest.fixture
def eng(tmp_path, clock, ha, gmail):
    return create_app(make_settings(tmp_path), clock=clock, ha=ha, gmail=gmail).state.engine


def email_items(engine, status=None):
    return [i for i in engine.work.items_for_state({}, {}) if i["kind"] == "email" and (status is None or i["status"] == status)]


def test_starred_emails_become_tasks(eng, gmail):
    gmail.star("1001", "Contract renewal for the CMS")
    run(eng.email.sync_gmail())
    [item] = email_items(eng)
    assert item["title"] == "Contract renewal for the CMS" and item["email_from"] == "Priya"
    assert item["key"] == "email:gmail:1001" and item["link"].endswith("#all/3e9")
    assert item["streams"] == [eng.work.find_stream("life-admin")["id"]]
    assert eng.email.status()["gmail"]["ok"] and eng.email.status()["gmail"]["starred"] == 1


def test_completing_unstars_and_archives_and_restore_stars_again(eng, gmail):
    gmail.star("1001", "Invoice")
    run(eng.email.sync_gmail())
    item = email_items(eng)[0]
    eng.work.complete(item["id"])
    run(eng.email.sync_gmail())
    assert gmail.mail["1001"] == {"subject": "Invoice", "from": "Priya", "starred": False, "inbox": False}
    assert eng.work.item(item["id"])["status"] == "done"  # not taken as "unstarred in Gmail"
    eng.work.reopen(item["id"])
    run(eng.email.sync_gmail())
    assert gmail.mail["1001"]["starred"] and gmail.mail["1001"]["inbox"]
    assert eng.work.item(item["id"])["status"] == "open"


def test_archiving_can_be_turned_off(eng, gmail):
    eng.work.update_settings({"email_done_archive": False})
    gmail.star("1001", "Invoice")
    run(eng.email.sync_gmail())
    eng.work.complete(email_items(eng)[0]["id"])
    run(eng.email.sync_gmail())
    assert not gmail.mail["1001"]["starred"] and gmail.mail["1001"]["inbox"]


def test_unstarring_in_gmail_takes_it_off_and_starring_brings_it_back(eng, gmail):
    gmail.star("1001", "Quote from EnviroGroup")
    run(eng.email.sync_gmail())
    item = email_items(eng)[0]
    gmail.mail["1001"]["starred"] = False
    run(eng.email.sync_gmail())
    assert email_items(eng) == []
    gmail.mail["1001"]["starred"] = True
    run(eng.email.sync_gmail())
    assert [i["id"] for i in email_items(eng)] == [item["id"]]  # same task, same history


def test_deleting_the_task_unstars_and_undo_stars_again(eng, gmail):
    gmail.star("1001", "Newsletter")
    run(eng.email.sync_gmail())
    item = email_items(eng)[0]
    eng.work.delete(item["id"])
    run(eng.email.sync_gmail())
    assert not gmail.mail["1001"]["starred"] and gmail.mail["1001"]["inbox"]  # unstarred, not archived
    assert email_items(eng) == []
    eng.work.undo()
    run(eng.email.sync_gmail())
    assert gmail.mail["1001"]["starred"]
    assert [i["title"] for i in email_items(eng)] == ["Newsletter"]


def test_renamed_task_keeps_its_name(eng, gmail):
    gmail.star("1001", "Re: stuff")
    run(eng.email.sync_gmail())
    item = email_items(eng)[0]
    eng.work.update_item(item["id"], {"title": "Reply to Priya about the launch"})
    gmail.mail["1001"]["subject"] = "Re: Re: stuff"
    run(eng.email.sync_gmail())
    assert eng.work.item(item["id"])["title"] == "Reply to Priya about the launch"


def test_failed_sign_in_is_reported_and_nothing_is_lost(eng, gmail):
    gmail.star("1001", "Invoice")
    run(eng.email.sync_gmail())
    gmail.fail = True
    run(eng.email.sync_gmail())
    st = eng.email.status()["gmail"]
    assert not st["ok"] and "refused" in st["error"]
    assert len(email_items(eng, "open")) == 1


def test_parse_gmail_fetch_response():
    data = [
        (b'1 (UID 42 X-GM-MSGID 1786012345678901234 X-GM-THRID 1786012345678900000 X-GM-LABELS ("\\\\Inbox" "\\\\Starred" "Work stuff") '
         b'BODY[HEADER.FIELDS (SUBJECT FROM DATE)] {120}',
         b"Subject: =?UTF-8?Q?Caf=C3=A9_quote?=\r\nFrom: \"Max Power Electrical\" <quotes@maxpower.example>\r\n"
         b"Date: Mon, 07 Dec 2026 09:15:00 +1100\r\n\r\n"),
        b")",
        (b'2 (UID 43 X-GM-MSGID 1786012345678909999 X-GM-THRID 1786012345678909999 X-GM-LABELS (\\Starred) '
         b'BODY[HEADER.FIELDS (SUBJECT FROM DATE)] {40}',
         b"From: someone@example.com\r\n\r\n"),
        b")",
    ]
    a, b = parse_fetch(data, "matt@gmail.com")
    assert a["id"] == "1786012345678901234" and a["subject"] == "Café quote"
    assert a["from_name"] == "Max Power Electrical" and a["from_addr"] == "quotes@maxpower.example"
    assert a["received"] == "2026-12-07T09:15:00+11:00" and a["in_inbox"]
    assert a["link"] == f"https://mail.google.com/mail/?authuser=matt@gmail.com#all/{1786012345678900000:x}"
    assert b["subject"] == "(no subject)" and not b["in_inbox"] and b["from_name"] == "someone@example.com"


def test_parse_helpers():
    assert _list_attrs(b'(\\HasNoChildren \\All) "/" "[Gmail]/Alle Nachrichten"') == ({"\\HasNoChildren", "\\All"}, "[Gmail]/Alle Nachrichten")
    assert _labels('X-GM-LABELS ("\\\\Inbox" Work "My \\"quoted\\" label") UID 1') == ["\\Inbox", "Work", 'My "quoted" label']


def test_outlook_emails_sent_in(app, tmp_path):
    client = TestClient(app, client=("172.30.32.1", 1234))
    key = {"Authorization": f"Bearer {integration_token(tmp_path)}"}
    body = {"source": "outlook", "emails": [
        {"id": "AAMk1", "subject": "Sprint review deck", "sender": "Priya", "link": "https://outlook.office.com/mail/id/AAMk1"},
        {"id": "AAMk2", "subject": "Budget sign-off", "sender": "Sam"}]}
    o = client.post("/api/integration/email", headers=key, json=body).json()
    assert {i["title"] for i in o["items"]} == {"Sprint review deck", "Budget sign-off"}
    assert {i["title"] for i in o["lists"]["work"]["items"]} >= {"Sprint review deck", "Budget sign-off"}
    # sent again: no duplicates; unflagged: off the lists
    client.post("/api/integration/email", headers=key, json=body)
    o = client.post("/api/integration/email", headers=key, json={"source": "outlook", "id": "AAMk2", "flagged": False}).json()
    titles = [i["title"] for i in o["lists"]["work"]["items"]]
    assert titles.count("Sprint review deck") == 1 and "Budget sign-off" not in titles
    assert client.post("/api/integration/email", headers=key, json={"source": "outlook", "subject": "x"}).status_code == 422
