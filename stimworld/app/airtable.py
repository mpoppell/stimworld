"""Airtable, for files: a photo, receipt, warranty or manual added in Stimworld becomes a record in the
base's Files table, with the file uploaded into it. Stimworld keeps a small thumbnail itself, so showing
files costs no Airtable calls (the free plan allows 1,000 a month, and Airtable's file links expire).

Needs a personal access token with data.records:read, data.records:write and schema.bases:read on one
base. The base needs a Files table with: Name, File (attachment), Type (Photo/Receipt/Warranty/Manual),
Date Added, Stimworld record (text), and optional links Asset (to Assets) and Plant (to Plants).
"""

from __future__ import annotations

import base64
import logging
from typing import Any

import httpx

log = logging.getLogger(__name__)

API = "https://api.airtable.com/v0"
CONTENT = "https://content.airtable.com/v0"
MAX_UPLOAD = 5 * 1024 * 1024
TYPES = ("Photo", "Receipt", "Warranty", "Manual", "Model")


class AirtableError(Exception):
    """Airtable couldn't be reached, refused, or the base isn't set up. The message is for the user."""


class Airtable:
    def __init__(self, token: str, base: str, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self.base = base.strip()
        self._client = httpx.AsyncClient(timeout=60, transport=transport,
                                         headers={"Authorization": f"Bearer {token.strip()}"})
        self._schema: dict | None = None

    async def close(self) -> None:
        await self._client.aclose()

    async def _call(self, method: str, url: str, json: dict | None = None) -> Any:
        try:
            resp = await self._client.request(method, url, json=json)
        except httpx.HTTPError as err:
            raise AirtableError(f"Couldn't reach Airtable: {err}") from err
        if resp.status_code in (401, 403):
            raise AirtableError("Airtable refused the token. Check its scopes (data.records:read, data.records:write, "
                                "schema.bases:read) and that it can use this base.")
        if resp.status_code == 404:
            raise AirtableError("Airtable couldn't find that base or table. Check airtable_base in the app's Configuration.")
        if resp.status_code == 429:
            raise AirtableError("Airtable says too many requests. Try again in a minute.")
        if resp.status_code >= 400:
            try:
                detail = resp.json().get("error", {})
                detail = detail.get("message") if isinstance(detail, dict) else detail
            except ValueError:
                detail = resp.text[:200]
            raise AirtableError(f"Airtable said no: {detail or resp.status_code}")
        return resp.json()

    async def schema(self) -> dict:
        """The Files and Assets tables' ids and the field ids we need. Read once, then kept."""
        if self._schema:
            return self._schema
        data = await self._call("GET", f"{API}/meta/bases/{self.base}/tables")
        tables = {t["name"].lower(): t for t in data.get("tables", [])}
        files = tables.get("files")
        if not files:
            raise AirtableError("The Airtable base has no Files table.")
        fields = {f["name"].lower(): f["id"] for f in files["fields"]}
        need = {"name": files["primaryFieldId"], "file": fields.get("file"), "type": fields.get("type"),
                "date": fields.get("date added"), "record": fields.get("stimworld record"),
                "asset": fields.get("asset"), "plant": fields.get("plant")}
        if not need["file"] or not need["record"]:
            raise AirtableError("The Files table needs a File attachment field and a Stimworld record text field.")
        assets = tables.get("assets")
        self._schema = {
            "files": files["id"], "f": need,
            "assets": assets["id"] if assets else None,
            "asset_name": assets["primaryFieldId"] if assets else None,
            "asset_status": next((f["id"] for f in assets["fields"] if f["name"].lower() == "status"), None) if assets else None,
        }
        return self._schema

    def record_url(self, table: str, record: str) -> str:
        return f"https://airtable.com/{self.base}/{table}/{record}"

    async def create_asset(self, name: str) -> str:
        s = await self.schema()
        if not s["assets"]:
            raise AirtableError("The Airtable base has no Assets table.")
        fields = {s["asset_name"]: name[:200]}
        if s["asset_status"]:
            fields[s["asset_status"]] = "Owned"
        rec = await self._call("POST", f"{API}/{self.base}/{s['assets']}", {"fields": fields, "typecast": True})
        return rec["id"]

    async def add_file(self, *, name: str, kind: str, owner: str, day: str, data: bytes, content_type: str,
                       filename: str, asset: str | None = None, plant: str | None = None) -> dict:
        """Make a Files record and upload the file into it: two API calls."""
        if len(data) > MAX_UPLOAD:
            raise AirtableError("That file is over Airtable's 5 MB upload limit.")
        s = await self.schema()
        f = s["f"]
        fields: dict[str, Any] = {f["name"]: name[:200], f["record"]: owner}
        if f["type"] and kind in TYPES:
            fields[f["type"]] = kind
        if f["date"]:
            fields[f["date"]] = day
        if asset and f["asset"]:
            fields[f["asset"]] = [asset]
        if plant and f["plant"]:
            fields[f["plant"]] = [plant]
        rec = await self._call("POST", f"{API}/{self.base}/{s['files']}", {"fields": fields, "typecast": True})
        await self._call("POST", f"{CONTENT}/{self.base}/{rec['id']}/{f['file']}/uploadAttachment",
                         {"contentType": content_type, "filename": filename[:200],
                          "file": base64.b64encode(data).decode("ascii")})
        return {"id": rec["id"], "url": self.record_url(s["files"], rec["id"])}

    async def plant_guides(self) -> dict[str, str]:
        """Each plant's generated care guide from the Plants table, by record id (one or two API calls)."""
        data = await self._call("GET", f"{API}/meta/bases/{self.base}/tables")
        plants = next((t for t in data.get("tables", []) if t["name"].lower() == "plants"), None)
        if not plants:
            return {}
        field = next((f["id"] for f in plants["fields"] if "plant information" in f["name"].lower()), None)
        if not field:
            return {}
        out: dict[str, str] = {}
        offset = None
        for _ in range(5):
            url = f"{API}/{self.base}/{plants['id']}?returnFieldsByFieldId=true&fields%5B%5D={field}" + (f"&offset={offset}" if offset else "")
            page = await self._call("GET", url)
            for rec in page.get("records", []):
                v = rec.get("fields", {}).get(field)
                text = v.get("value") if isinstance(v, dict) else v
                if text:
                    out[rec["id"]] = str(text).strip()
            offset = page.get("offset")
            if not offset:
                break
        return out

    async def delete_file(self, record: str) -> None:
        s = await self.schema()
        await self._call("DELETE", f"{API}/{self.base}/{s['files']}/{record}")
