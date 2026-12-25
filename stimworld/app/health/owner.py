"""Who has the log (health)
For: whether Wellbeing or Stimworld has Pops's health log, when Stimworld is ready to take over, and taking over and handing back.
Remember: until Stimworld owns it, health.db is only a copy, so nothing in Health may change it. Taking over is only
final once Wellbeing confirms; handing back is offered for 14 days, or until Wellbeing is switched off."""

from __future__ import annotations

import json
from datetime import datetime, timedelta
from pathlib import Path

from ..work import ValidationError
from .wellbeing.db import Database
from .wellbeing.export import export_person

FILE = "health-owner.json"
MATCHED_DAYS = 2           # days in a row the side-by-side check must match before taking over
HAND_BACK_DAYS = 14


class Owner:
    def __init__(self, data_dir: Path, clock) -> None:
        self.path, self.clock = Path(data_dir) / FILE, clock

    def state(self) -> dict:
        try:
            s = json.loads(self.path.read_text())
            return {"owner": s["owner"], "since": s.get("since"), **({"wellbeing_off": s["wellbeing_off"]} if s.get("wellbeing_off") else {})}
        except (OSError, ValueError, KeyError):
            return {"owner": "wellbeing", "since": None}

    @property
    def stimworld(self) -> bool:
        return self.state()["owner"] == "stimworld"

    def ready(self, compare: dict | None) -> dict:
        matched = 0
        for _, d in sorted(((compare or {}).get("days") or {}).items(), reverse=True):
            if d.get("differences") or not d.get("compared"):
                break
            matched += 1
        return {"ready": matched >= MATCHED_DAYS, "matched_days": matched}

    def can_hand_back(self) -> bool:
        s = self.state()
        return s["owner"] == "stimworld" and bool(s["since"]) and not s.get("wellbeing_off") and \
            self.clock() - datetime.fromisoformat(s["since"]) <= timedelta(days=HAND_BACK_DAYS)

    def _write(self, owner: str, since: str | None, **more) -> None:
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps({"owner": owner, "since": since, **more}))
        tmp.replace(self.path)

    async def take_over(self, copy, user_id: str) -> dict:
        if self.stimworld:
            raise ValidationError("Stimworld already has your health log")
        await copy.copy(user_id)          # one last copy, with everything up to now
        await copy.handover(user_id)      # raises if Wellbeing doesn't confirm: then nothing changes
        self._write("stimworld", self.clock().isoformat(timespec="seconds"))
        return self.state()

    async def hand_back(self, copy, user_id: str) -> dict:
        if not self.can_hand_back():
            raise ValidationError("Handing back to Wellbeing is only possible in the first 14 days")
        await copy.takeback(user_id, export_person(Database(copy.path), user_id))
        self._write("wellbeing", None)
        return self.state()

    async def switch_off(self, ha) -> dict:
        """Switch Wellbeing off, through Stimworld's integration (switch_off_wellbeing). Hand back ends with it."""
        from ..ha import ActionFailed
        s = self.state()
        if s["owner"] != "stimworld":
            raise ValidationError("Take over from Wellbeing first")
        if s.get("wellbeing_off"):
            raise ValidationError("Wellbeing is already switched off")
        try:
            result = await ha.run_action("stimworld", "switch_off_wellbeing", {})
        except ActionFailed as err:
            raise ValidationError(str(err)) from None
        self._write("stimworld", s["since"], wellbeing_off=self.clock().isoformat(timespec="seconds"))
        return result
