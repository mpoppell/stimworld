import pytest

from app.work import ValidationError, safe_link


@pytest.mark.parametrize("ok", ["https://a.b", "HTTP://a.b", "mailto:me@x.au", "tel:+61400000000"])
def test_allowed_addresses(ok):
    assert safe_link(ok) == ok


@pytest.mark.parametrize("bad", ["javascript:alert(1)", "JavaScript:x", " javascript:x", "\tjavascript:x",
                                 "data:text/html,x", "vbscript:x", "file:///etc/passwd", "//evil.com", "ftp://x",
                                 "https://a.b/\x00x", "java\nscript:x"])
def test_refused_addresses(bad):
    with pytest.raises(ValidationError, match="Links start with"):
        safe_link(bad)


def test_empty_is_none():
    assert safe_link("  ") is None


def test_task_link_accepts_mailto(client):
    item = client.post("/api/items", json={"title": "Email Dana"}).json()["item"]
    r = client.patch(f"/api/items/{item['id']}", json={"link": "mailto:dana@example.com"})
    assert r.status_code == 200 and r.json()["item"]["link"] == "mailto:dana@example.com"


def test_task_link_refuses_javascript(client):
    r = client.post("/api/items", json={"title": "Bad", "link": "javascript:alert(1)"})
    assert r.status_code == 422 and "Links start with" in r.json()["detail"]


def test_thing_link_refuses_javascript(client):
    r = client.post("/api/things", json={"name": "Drill", "details": {"link": "javascript:alert(1)"}})
    assert r.status_code == 422
    drill = client.post("/api/things", json={"name": "Drill", "details": {"link": "https://bunnings.com.au"}}).json()["thing"]
    r = client.patch(f"/api/things/{drill['id']}", json={"details": {"link": "JavaScript:x"}})
    assert r.status_code == 422


def test_custom_url_field_refuses_javascript(client):
    key = client.post("/api/register/fields", json={"label": "Manual", "type": "url"}).json()["field"]["key"]
    r = client.post("/api/things", json={"name": "Oven", "details": {key: "javascript:alert(1)"}})
    assert r.status_code == 422
    ok = client.post("/api/things", json={"name": "Oven", "details": {key: "tel:131313"}}).json()["thing"]
    assert ok["details"][key] == "tel:131313"
    text_key = client.post("/api/register/fields", json={"label": "Note", "type": "text"}).json()["field"]["key"]
    assert client.post("/api/things", json={"name": "Jar", "details": {text_key: "javascript is fun"}}).status_code == 200
