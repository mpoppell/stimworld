"""Runtime settings for the app.

Inside Home Assistant everything lives under /data and the Supervisor provides
SUPERVISOR_TOKEN. For local development set STIMWORLD_DEV=1 and optionally
STIMWORLD_DATA_DIR.
"""

from __future__ import annotations

import json
import os
import socket
from dataclasses import dataclass
from pathlib import Path

# The only address Home Assistant ingress proxies requests from.
INGRESS_IP = "172.30.32.2"


@dataclass(frozen=True)
class Settings:
    data_dir: Path
    dev_mode: bool
    log_level: str
    supervisor_token: str | None
    ha_api_url: str
    port: int
    panel_path: str | None = None      # where tapping a notification opens the app
    ha_config_dir: Path | None = None  # Home Assistant's config folder, to install the companion integration
    hostname: str | None = None        # how Home Assistant reaches this app on the internal network
    gmail_address: str | None = None   # from the app's Configuration tab in Home Assistant
    gmail_app_password: str | None = None
    asana_token: str | None = None
    airtable_token: str | None = None   # for files: photos, receipts, warranties and manuals
    airtable_base: str | None = None

    @property
    def db_path(self) -> Path:
        return self.data_dir / "stimworld.db"


def load_settings() -> Settings:
    data_dir = Path(os.environ.get("STIMWORLD_DATA_DIR", "/data"))
    options: dict = {}
    options_file = data_dir / "options.json"
    if options_file.exists():
        try:
            options = json.loads(options_file.read_text())
        except (OSError, ValueError):
            options = {}

    # Inside Home Assistant the container hostname is the app slug with dashes,
    # and the sidebar page lives at /<slug>.
    panel_path = os.environ.get("STIMWORLD_PANEL_PATH")
    hostname = os.environ.get("HOSTNAME") or socket.gethostname()
    if not panel_path and os.environ.get("SUPERVISOR_TOKEN") and hostname:
        panel_path = "/" + hostname.replace("-", "_")

    return Settings(
        data_dir=data_dir,
        dev_mode=os.environ.get("STIMWORLD_DEV") == "1",
        log_level=str(options.get("log_level", "info")).upper(),
        supervisor_token=os.environ.get("SUPERVISOR_TOKEN"),
        ha_api_url=os.environ.get("STIMWORLD_HA_API_URL", "http://supervisor/core/api"),
        port=int(os.environ.get("STIMWORLD_PORT", "8099")),
        panel_path=panel_path,
        ha_config_dir=Path(os.environ.get("STIMWORLD_HA_CONFIG", "/homeassistant")),
        hostname=hostname,
        gmail_address=(str(options.get("gmail_address") or os.environ.get("STIMWORLD_GMAIL_ADDRESS") or "").strip() or None),
        gmail_app_password=(str(options.get("gmail_app_password") or os.environ.get("STIMWORLD_GMAIL_APP_PASSWORD") or "").strip() or None),
        asana_token=(str(options.get("asana_token") or os.environ.get("STIMWORLD_ASANA_TOKEN") or "").strip() or None),
        airtable_token=(str(options.get("airtable_token") or os.environ.get("STIMWORLD_AIRTABLE_TOKEN") or "").strip() or None),
        airtable_base=(str(options.get("airtable_base") or os.environ.get("STIMWORLD_AIRTABLE_BASE") or "").strip() or None),
    )
