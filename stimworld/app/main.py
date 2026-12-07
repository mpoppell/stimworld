"""Stimworld web server.

Home Assistant ingress proxies every request from 172.30.32.2. Requests from anywhere else are
refused, except the companion integration's, which carry its own key.
"""

from __future__ import annotations

import asyncio
import logging
import os
import secrets
from contextlib import asynccontextmanager
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import Body, FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from . import __version__, companion
from .api import build_router
from .db import Conflict, Database, NotFound
from .engine import Engine
from .asana import AsanaClient
from .gmail import GmailMailbox
from .ha import HomeAssistant
from .settings import INGRESS_IP, Settings, load_settings
from .timer import TimerError
from .work import ValidationError

log = logging.getLogger("stimworld")

STATIC_DIR = Path(__file__).parent / "static"


def _zone(name: str | None) -> ZoneInfo | None:
    try:
        return ZoneInfo(name) if name else None
    except (ZoneInfoNotFoundError, ValueError):
        return None


def create_app(settings: Settings, background: bool = False, clock=None, ha: HomeAssistant | None = None,
               gmail: GmailMailbox | None = None, asana: AsanaClient | None = None) -> FastAPI:
    db = Database(settings.db_path)
    version = db.migrate()
    log.info("Database ready at %s (schema v%s)", settings.db_path, version)

    ha = ha or HomeAssistant(settings.ha_api_url, settings.supervisor_token)
    token = companion.integration_token(settings.data_dir)
    if gmail is None and settings.gmail_address and settings.gmail_app_password:
        gmail = GmailMailbox(settings.gmail_address, settings.gmail_app_password)
    asana_source = "test" if asana is not None else None
    if asana is None:
        pasted = db.kv_get("asana_token")  # pasted into Stimworld's own setup
        if pasted:
            asana, asana_source = AsanaClient(pasted), "app"
        elif settings.asana_token:  # or set in the app's Configuration in Home Assistant
            asana, asana_source = AsanaClient(settings.asana_token), "config"
    engine = Engine(db, ha, tz=_zone(os.environ.get("TZ")), panel_path=settings.panel_path, clock=clock, gmail=gmail,
                    asana=asana)
    engine.asana.token_source = asana_source
    engine.work.seed()

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        tasks = []
        if background:
            config = await ha.get_config()
            tz = _zone((config or {}).get("time_zone"))
            if tz:
                engine.tz = tz
            log.info("Using time zone %s", engine.tz.key)
            if settings.hostname and settings.supervisor_token:
                state = companion.install(settings.ha_config_dir, f"http://{settings.hostname}:{settings.port}", token)
                if state in ("installed", "updated"):
                    await ha.call_service("persistent_notification", "create", {
                        "notification_id": "stimworld_companion",
                        "title": "Stimworld",
                        "message": ("Stimworld's entities, to-do lists and actions are ready. Restart Home Assistant, "
                                    "then add **Stimworld** in Settings → Devices & services."
                                    if state == "installed" else
                                    "The Stimworld integration was updated. Restart Home Assistant to use the new version."),
                    })
            await engine.refresh_presence()
            await engine.refresh_holiday()
            engine.last_context = engine.context_info()["context"]
            tasks.append(asyncio.create_task(engine.run()))
            tasks.append(asyncio.create_task(
                ha.listen(engine.handle_event, ["mobile_app_notification_action", "state_changed"])))
        yield
        for t in tasks:
            t.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        await ha.close()
        if engine.asana.client:
            await engine.asana.client.close()

    app = FastAPI(title="Stimworld", version=__version__, docs_url=None, redoc_url=None, lifespan=lifespan)
    app.state.db = db
    app.state.engine = engine

    @app.middleware("http")
    async def only_from_ingress(request: Request, call_next):
        client_ip = request.client.host if request.client else None
        if request.url.path.startswith("/api/integration/"):
            if secrets.compare_digest(request.headers.get("Authorization", ""), f"Bearer {token}"):
                return await call_next(request)
            return JSONResponse({"detail": "Wrong or missing key"}, status_code=401)
        if not settings.dev_mode and client_ip != INGRESS_IP:
            log.warning("Rejected request from %s (not Home Assistant ingress)", client_ip)
            return JSONResponse({"detail": "Access only through Home Assistant"}, status_code=403)
        return await call_next(request)

    @app.exception_handler(ValidationError)
    async def validation_error(_: Request, exc: ValidationError) -> JSONResponse:
        return JSONResponse({"detail": str(exc)}, status_code=422)

    @app.exception_handler(TimerError)
    async def timer_error(_: Request, exc: TimerError) -> JSONResponse:
        return JSONResponse({"detail": str(exc)}, status_code=422)

    @app.exception_handler(ValueError)
    async def value_error(_: Request, exc: ValueError) -> JSONResponse:
        return JSONResponse({"detail": str(exc)}, status_code=422)

    @app.exception_handler(NotFound)
    async def not_found(_: Request, exc: NotFound) -> JSONResponse:
        return JSONResponse({"detail": str(exc)}, status_code=404)

    @app.exception_handler(Conflict)
    async def conflict(_: Request, exc: Conflict) -> JSONResponse:
        return JSONResponse({"detail": str(exc)}, status_code=409)

    app.include_router(build_router(engine))

    @app.get("/api/status")
    async def status() -> dict:
        return {"version": __version__, "schema_version": db.schema_version(),
                "home_assistant": await ha.check(), "listening": ha.connected, "time_zone": engine.tz.key}

    # ----- for the companion Home Assistant integration (key-protected, see the middleware) -----

    @app.get("/api/integration/overview")
    def integration_overview() -> dict:
        return engine.overview()

    @app.post("/api/integration/context")
    async def integration_context(payload: dict = Body(...)) -> dict:
        await engine.set_context(str(payload.get("context") or ""))
        return engine.overview()

    @app.post("/api/integration/add")
    async def integration_add(payload: dict = Body(...)) -> dict:
        """Add a task from Home Assistant: the add_task action, Assist, or a to-do list entity."""
        title = str(payload.get("title") or "").strip()
        ctx = payload.get("context")
        extra = {k: payload[k] for k in ("streams", "planned_day", "importance", "description", "focus")
                 if payload.get(k)}
        if payload.get("stream"):
            extra["streams"] = [payload["stream"]]
        if payload.get("parse", True):
            item = await engine.quick_add(title, ctx, extra)
        else:
            item = await engine.item_create({"title": title, "context": ctx, **extra})
        return {**engine.overview(), "item": item}

    @app.post("/api/integration/item")
    async def integration_item(payload: dict = Body(...)) -> dict:
        """Change an item from a to-do list entity: complete, reopen, rename, delete."""
        item_id = int(payload.get("id"))
        action = payload.get("action")
        if action in ("complete", "reopen", "delete"):
            await engine.item_action(item_id, action)
        elif action == "update":
            changes = {k: payload[k] for k in ("title", "description") if k in payload}
            if "due" in payload:
                changes["planned_day"] = payload["due"]
            await engine.item_update(item_id, changes)
        else:
            raise ValidationError("Unknown action")
        return engine.overview()

    @app.post("/api/integration/email")
    async def integration_email(payload: dict = Body(...)) -> dict:
        """Flagged emails from Outlook (or another mailbox), sent in by whatever reads them.
        One email, or {"emails": [...]}. Metadata only: id, subject, sender, received, link, flagged."""
        emails = payload.get("emails") if isinstance(payload.get("emails"), list) else [payload]
        items = [engine.email.import_email({"source": payload.get("source"), **e}) for e in emails]
        await engine.changed("email")
        return {**engine.overview(), "items": [{"id": i.get("id"), "title": i.get("title")} for i in items if i]}

    @app.post("/api/integration/timer")
    async def integration_timer(payload: dict = Body(...)) -> dict:
        data = dict(payload)
        if data.get("item"):
            ref = str(data.pop("item")).strip()
            items = engine.work.items_for_state({}, {})
            match = next((i for i in items if str(i["id"]) == ref or i["title"].lower() == ref.lower()), None) \
                or next((i for i in items if ref.lower() in i["title"].lower() and i["status"] == "open"), None)
            if not match:
                raise NotFound(f"No task called {ref!r}")
            data["item_id"] = match["id"]
        await engine.timer_action(str(data.pop("action", "toggle")), data)
        return engine.overview()

    index_html = (STATIC_DIR / "index.html").read_text().replace("{{v}}", __version__)

    @app.get("/", include_in_schema=False)
    def index() -> HTMLResponse:
        return HTMLResponse(index_html, headers={"Cache-Control": "no-cache"})

    app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
    return app


def run() -> None:
    import uvicorn

    settings = load_settings()
    logging.basicConfig(level=settings.log_level, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)
    app = create_app(settings, background=True)

    class _QuietPolls(logging.Filter):
        def filter(self, record: logging.LogRecord) -> bool:
            msg = record.getMessage()
            return "/api/integration/overview" not in msg and "/api/state" not in msg

    logging.getLogger("uvicorn.access").addFilter(_QuietPolls())
    uvicorn.run(app, host="0.0.0.0", port=settings.port, log_level=settings.log_level.lower(), proxy_headers=False)


if __name__ == "__main__":
    run()
