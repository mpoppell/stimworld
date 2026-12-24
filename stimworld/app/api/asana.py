"""Asana routes (api)
For: the API for Asana: connecting, rules, previews and Sync to Asana.
Remember: titles and notes go to Asana only on Sync to Asana."""

from __future__ import annotations

from fastapi import Body
from fastapi import APIRouter
from ..engine import Engine


def add(r: APIRouter, engine: Engine, fresh) -> None:
    # ----- Asana -----

    def _asana_ready():
        from ..work import ValidationError
        if not engine.asana.client:
            raise ValidationError("Add your Asana token in the app's Configuration tab first")

    @r.post("/asana/token")
    async def asana_token(payload: dict = Body(...)) -> dict:
        """Paste a personal access token: it's checked with Asana before it's kept."""
        from ..asana import AsanaClient, AsanaError
        from ..work import ValidationError
        token = str(payload.get("token") or "").strip()
        if len(token) < 20 or " " in token:
            raise ValidationError("That doesn't look like an Asana token. Copy the whole token from Asana and paste it here.")
        client = engine.make_asana(token)
        try:
            me = await client.me()
        except AsanaError as err:
            await client.close()
            raise ValidationError(str(err)) from err
        engine.db.kv_set("asana_token", token)
        await engine.asana.connect(client, "app")
        engine.db.kv_set("asana_status", None)
        await engine.sync_asana(full=True)
        await engine.changed("asana")
        return fresh(asana_me={"name": me.get("name"), "workspaces": [w.get("name") for w in me.get("workspaces") or []]})

    @r.delete("/asana/token")
    async def asana_disconnect() -> dict:
        from ..work import ValidationError
        if engine.asana.token_source == "config":
            raise ValidationError("This token is set in Home Assistant: Settings → Apps → Stimworld → Configuration. "
                                  "Clear asana_token there and restart Stimworld.")
        engine.work.update_settings({"asana": {"enabled": False}})
        engine.asana.apply()  # Asana's tasks leave your lists
        engine.db.kv_set("asana_token", None)
        await engine.asana.connect(None, None)
        await engine.changed("asana")
        return fresh(message="Asana disconnected. Its tasks have left your lists.")

    @r.post("/setup/dismiss")
    async def setup_dismiss(payload: dict | None = Body(None)) -> dict:
        engine.db.kv_set("setup_dismissed", not (payload or {}).get("show"))
        await engine.changed("setup")
        return fresh()

    @r.post("/asana/refresh")
    async def asana_refresh() -> dict:
        """Read everything from Asana again (Settings → Asana → Refresh)."""
        _asana_ready()
        await engine.sync_asana(full=True)
        st = engine.asana.status()
        if not st.get("ok"):
            from ..work import ValidationError
            raise ValidationError(st.get("error") or "Couldn't read Asana")
        return fresh(message=f"Read {st.get('cached', 0)} open Asana tasks")

    @r.post("/asana/preview")
    def asana_preview(payload: dict | None = Body(None)) -> dict:
        """What a slice would bring in: send draft settings, nothing is saved."""
        _asana_ready()
        return engine.asana.preview(payload or {})

    @r.post("/asana/notes")
    async def asana_notes(payload: dict = Body(...)) -> dict:
        """Change a notes field (Notes / Next Steps) or the description, in Asana."""
        _asana_ready()
        await engine.asana_notes(int(payload["item"]), str(payload.get("name") or ""), str(payload.get("text") or ""))
        return fresh()

    @r.post("/asana/title")
    async def asana_title(payload: dict = Body(...)) -> dict:
        """Rename the task in Asana."""
        _asana_ready()
        await engine.asana_title(int(payload["item"]), str(payload.get("title") or ""))
        return fresh()

    @r.post("/asana/subtask")
    async def asana_subtask(payload: dict = Body(...)) -> dict:
        _asana_ready()
        from ..asana import AsanaError
        from ..work import ValidationError
        try:
            await engine.asana.set_subtask(str(payload["gid"]), bool(payload.get("completed", True)))
        except AsanaError as err:
            raise ValidationError(str(err)) from err
        await engine.changed("asana")
        return fresh()

    @r.post("/sync")
    async def sync() -> dict:
        await engine.sync_todos()
        await engine.sync_email()
        await engine.sync_asana()
        await engine.refresh_presence()
        return fresh()
