"""Checklist (work)
For: a checklist inside a task: steps that don't need to be tasks of their own, each with words and a tick, kept with the task in Stimworld (not sent to Asana).
Remember: the screens send the whole list each time; a step keeps its id so a tick follows it. Empty steps are dropped; a repeat copies the steps unticked."""

from __future__ import annotations

import json
import secrets

from .basics import ValidationError

MOST = 200


def clean_steps(steps) -> list[dict]:
    if not isinstance(steps, list) or len(steps) > MOST or not all(isinstance(s, dict) for s in steps):
        raise ValidationError(f"A checklist is a list of up to {MOST} steps")
    out = []
    for s in steps:
        text = " ".join(str(s.get("text") or "").split())[:300]
        if text:
            sid = str(s.get("id") or "")[:20] or secrets.token_hex(4)
            out.append({"id": sid, "text": text, "done": bool(s.get("done"))})
    return out


class ChecklistPart:
    def set_checklist(self, item_id: int, steps) -> None:
        row = self._raw(item_id)
        extra = json.loads(row["extra"] or "{}")
        steps = clean_steps(steps)
        if steps:
            extra["checklist"] = steps
        else:
            extra.pop("checklist", None)
        self.db.run("UPDATE items SET extra = ? WHERE id = ?", (json.dumps(extra), item_id))
